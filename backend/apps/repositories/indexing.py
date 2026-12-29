"""Reads the code of a repository into the database, so that it can be searched."""

import gzip
import hashlib
import tarfile
import zlib
from collections import Counter
from collections.abc import Iterator
from tempfile import TemporaryFile
from typing import IO

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import APIException

from ai_engine.rag import chunking, files, redaction, terms
from apps.repositories import github
from apps.repositories.models import IndexStatus, Repository, RepositoryChunk, RepositoryFile

# Part of each file's fingerprint. Raise it when splitting, words or redaction change.
INDEX_VERSION = 1
MAX_UNPACKED_BYTES = 500 * 1024 * 1024
MAX_FILES = 5000
MAX_READ_BYTES = 15 * 1024 * 1024
MAX_PATH_LENGTH = 1000


class IndexingFailed(APIException):
    """The message is shown to people."""


class _LimitedReader:
    """Stops an archive that unpacks into far more data than expected."""

    def __init__(self, source: IO[bytes]):
        self._source = source
        self._left = MAX_UNPACKED_BYTES

    def read(self, size: int) -> bytes:
        data = self._source.read(size)
        self._left -= len(data)
        if self._left < 0:
            raise IndexingFailed("This repository is too large to read.")
        return data


def index(repository: Repository) -> None:
    try:
        sha = github.get_head_sha(repository.full_name, repository.default_branch)
    except github.EmptyRepository:
        repository.files.all().delete()
        _save(repository, sha="", skipped=Counter(), is_partial=False)
        return
    with TemporaryFile() as archive:
        github.download_archive(repository.full_name, sha, archive)
        archive.seek(0)
        try:
            with transaction.atomic():
                skipped, is_partial = _store(repository, archive)
                _save(repository, sha=sha, skipped=skipped, is_partial=is_partial)
        except (tarfile.TarError, EOFError, gzip.BadGzipFile, zlib.error) as error:
            raise IndexingFailed("GitHub sent an incomplete copy. Try again.") from error


def read_files(repository: Repository, paths: set[str] | None = None) -> dict[str, str]:
    """The full text of some or all files, at the commit that was read last."""
    with TemporaryFile() as archive:
        github.download_archive(repository.full_name, repository.indexed_sha, archive)
        archive.seek(0)
        found: dict[str, str] = {}
        size = 0
        for path, data, reason in _read_archive(archive):
            if reason or (paths is not None and path not in paths):
                continue
            text = files.decode(data)
            if text is None:
                continue
            size += len(data)
            if size > MAX_READ_BYTES:
                raise IndexingFailed("This repository is too large for the agents to test.")
            found[path] = text
    return found


def _store(repository: Repository, archive: IO[bytes]) -> tuple[Counter, bool]:
    known = {
        path: (pk, content_hash)
        for pk, path, content_hash in repository.files.values_list("pk", "path", "content_hash")
    }
    skipped: Counter = Counter()
    kept = set()
    is_partial = False
    for path, data, reason in _read_archive(archive):
        text = None if reason else files.decode(data)
        if text is None:
            skipped[reason or "not_code"] += 1
            continue
        if len(kept) == MAX_FILES:
            is_partial = True
            break
        kept.add(path)
        content_hash = hashlib.sha256(b"%d:" % INDEX_VERSION + data).hexdigest()
        file_id, known_hash = known.get(path, (None, ""))
        if content_hash == known_hash:
            continue
        if file_id:
            RepositoryFile.objects.filter(pk=file_id).delete()
        _store_file(repository, path, text, content_hash)
    gone = [pk for path, (pk, _) in known.items() if path not in kept]
    RepositoryFile.objects.filter(pk__in=gone).delete()
    return skipped, is_partial


def _read_archive(archive: IO[bytes]) -> Iterator[tuple[str, bytes, str]]:
    """Nothing is unpacked to disk, so paths and links inside the archive cannot do harm."""
    with (
        gzip.GzipFile(fileobj=archive) as unpacked,
        tarfile.open(fileobj=_LimitedReader(unpacked), mode="r|") as members,
    ):
        for member in members:
            # The first folder is added by GitHub.
            path = member.name.partition("/")[2]
            if not member.isfile() or not path or len(path) > MAX_PATH_LENGTH:
                continue
            reason = files.skip_reason(path, member.size)
            source = None if reason else members.extractfile(member)
            yield path, source.read() if source else b"", reason


def _store_file(repository: Repository, path: str, text: str, content_hash: str) -> None:
    language = files.language_of(path)
    file = RepositoryFile.objects.create(
        repository=repository, path=path, language=language, content_hash=content_hash
    )
    path_terms = terms.terms_in(path)
    RepositoryChunk.objects.bulk_create(
        RepositoryChunk(
            repository=repository,
            file=file,
            start_line=chunk.start_line,
            end_line=chunk.end_line,
            symbol=chunk.symbol,
            content=chunk.content,
            # A match in a name says more than one in the text, so names count again.
            terms=[
                *path_terms,
                *terms.terms_in(chunk.symbol) * 2,
                *terms.terms_in(chunk.content),
            ],
        )
        for chunk in chunking.split(redaction.redact(text), language)
    )


def _save(repository: Repository, *, sha: str, skipped: Counter, is_partial: bool) -> None:
    # An update, because the repository may have been disconnected in the meantime.
    Repository.objects.filter(pk=repository.pk).update(
        index_status=IndexStatus.READY,
        index_error="",
        indexed_sha=sha,
        indexed_at=timezone.now(),
        index_stats={
            "files": repository.files.count(),
            "chunks": repository.chunks.count(),
            "skipped": dict(skipped),
            "is_partial": is_partial,
        },
    )
