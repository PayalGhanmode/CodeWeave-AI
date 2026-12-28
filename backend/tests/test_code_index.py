import gzip
import io
import subprocess
import sys
import tarfile
from datetime import timedelta

import pytest
from django.utils import timezone

from ai_engine.rag import chunking, files, redaction, terms
from apps.repositories import github, indexing
from apps.repositories.models import IndexStatus, Repository, RepositoryChunk, RepositoryFile

CART = """import json


# Adds up the cart.
def cart_total(items):
    return sum(item.price for item in items)


class Cart:
    def add(self, item):
        self.items.append(item)
"""


def make_archive(contents: dict[str, str | bytes]) -> bytes:
    buffer = io.BytesIO()
    with tarfile.open(fileobj=buffer, mode="w:gz") as archive:
        for path, content in contents.items():
            data = content.encode() if isinstance(content, str) else content
            member = tarfile.TarInfo(f"shop-abc/{path}")
            member.size = len(data)
            archive.addfile(member, io.BytesIO(data))
        link = tarfile.TarInfo("shop-abc/link.py")
        link.type = tarfile.SYMTYPE
        link.linkname = "/etc/passwd"
        archive.addfile(link)
    return buffer.getvalue()


@pytest.fixture
def code(monkeypatch):
    """The files of the repository on GitHub. Tests change them freely."""
    contents = {"shop/cart.py": CART}
    monkeypatch.setattr(github, "get_head_sha", lambda name, branch: "abc123")
    monkeypatch.setattr(
        github, "download_archive", lambda name, sha, target: target.write(make_archive(contents))
    )
    return contents


def make_repository(organization, github_id=1) -> Repository:
    return Repository.objects.create(
        organization=organization,
        github_id=github_id,
        full_name="acme/shop",
        avatar_url="https://avatars.githubusercontent.com/u/1",
        html_url="https://github.com/acme/shop",
        default_branch="main",
        stars=0,
        open_issues=0,
        synced_at=timezone.now(),
    )


@pytest.fixture
def shop(team):
    return make_repository(team["owner"].organization)


@pytest.fixture
def url(shop):
    return f"/api/v1/organizations/{shop.organization_id}/repositories/{shop.pk}/"


@pytest.fixture
def read_code(team, client_for, url, code, django_capture_on_commit_callbacks):
    def read():
        with django_capture_on_commit_callbacks(execute=True):
            response = client_for(team["member"].user).post(f"{url}index/")
        assert response.status_code == 202
        return Repository.objects.get()

    return read


def test_python_is_split_by_definition_with_exact_lines():
    chunks = chunking.split(CART, "python")
    assert [(c.symbol, c.start_line, c.end_line) for c in chunks] == [
        ("", 1, 1),
        ("cart_total", 4, 6),
        ("Cart", 9, 11),
    ]
    assert chunks[1].content.startswith("# Adds up the cart.")


def test_a_long_class_is_split_by_method():
    methods = "\n".join(f"    def step_{n}(self):\n        return {n}\n" for n in range(40))
    chunks = chunking.split(f"class Job:\n    size = 1\n\n{methods}", "python")
    assert chunks[0].symbol == "Job"
    assert chunks[1].symbol == "Job.step_0"
    assert len(chunks) == 41


def test_typescript_and_markdown_sections_have_names():
    code = "export const add = (a: number) => a\n\ninterface Item {\n  id: string\n}\n"
    assert [c.symbol for c in chunking.split(code, "typescript")] == ["add", "Item"]
    text = "# Setup\n```\n# not a heading\n```\n## Run\nGo\n"
    assert [c.symbol for c in chunking.split(text, "markdown")] == ["Setup", "Run"]


@pytest.mark.parametrize("language", ["python", "tsx", "markdown", "text"])
def test_every_line_is_kept_even_when_the_code_is_broken(language):
    text = "\n".join(f"def broken{n}( {{ x{n}" for n in range(200))
    chunks = chunking.split(text, language)
    assert "\n".join(chunk.content for chunk in chunks) == text
    assert max(c.end_line - c.start_line for c in chunks) < chunking.MAX_LINES


@pytest.mark.parametrize(
    ("path", "reason"),
    [
        ("app/.env", "secret"),
        (".env.production", "secret"),
        ("deploy/server.pem", "secret"),
        ("config/secrets.yaml", "secret"),
        ("credentials.json", "secret"),
        (".env.example", ""),
        ("core/secrets.py", ""),
        ("web/node_modules/a/index.js", "generated"),
        ("uv.lock", "generated"),
        ("logo.png", "not_code"),
        ("src/app.py", ""),
    ],
)
def test_which_files_are_left_out(path, reason):
    assert files.skip_reason(path, 10) == reason


def test_secrets_are_replaced_and_lines_stay_in_place():
    text = (
        'API_KEY = "abcd1234efgh"\n'
        "-----BEGIN RSA PRIVATE KEY-----\nMIIabc\n-----END RSA PRIVATE KEY-----\n"
        "url = postgres://shop:hunter2@db/shop\n"
        "token = ghp_" + "a" * 36 + "\n"
        "password = get_password()\n"
    )
    clean = redaction.redact(text)
    for secret in ("abcd1234efgh", "MIIabc", "hunter2", "ghp_"):
        assert secret not in clean
    assert clean.count("\n") == text.count("\n")
    assert "password = get_password()" in clean


def test_words_match_across_naming_styles():
    assert terms.terms_in("getUserNames") == ["getusernames", "get", "user", "name"]
    assert "name" in terms.terms_in("USER_NAME")
    assert terms.query_terms("How does the cart work?") == ["cart"]
    assert terms.query_terms("this") == ["this"]


def test_the_engine_never_imports_django():
    script = (
        "import sys; import ai_engine.rag.chunking, ai_engine.rag.files, "
        "ai_engine.rag.redaction, ai_engine.rag.terms; sys.exit('django' in sys.modules)"
    )
    assert subprocess.run([sys.executable, "-c", script], check=False).returncode == 0  # noqa: S603


def test_code_is_read_and_found_with_exact_lines(team, client_for, url, code, read_code):
    code["docs/notes.md"] = "# Notes\nNothing about totals.\n"
    code[".env"] = "SECRET=1"
    repository = read_code()
    assert repository.index_status == IndexStatus.READY
    assert repository.indexed_sha == "abc123"
    assert repository.index_stats["files"] == 2
    assert repository.index_stats["skipped"] == {"secret": 1}
    data = client_for(team["viewer"].user).post(
        f"{url}search/", {"query": "how is the cart total added up?"}, "json"
    )
    best = data.data["results"][0]
    assert (best["path"], best["symbol"]) == ("shop/cart.py", "cart_total")
    assert (best["start_line"], best["end_line"]) == (4, 6)
    assert data.data["commit_sha"] == "abc123"


def test_reading_again_only_replaces_what_changed(code, read_code):
    code["a.py"] = "a = 1\n"
    code["b.py"] = "b = 1\n"
    read_code()
    before = dict(RepositoryFile.objects.values_list("path", "pk"))
    code["a.py"] = "a = 2\n"
    del code["b.py"]
    read_code()
    after = dict(RepositoryFile.objects.values_list("path", "pk"))
    assert after.keys() == {"a.py", "shop/cart.py"}
    assert after["shop/cart.py"] == before["shop/cart.py"]
    assert RepositoryChunk.objects.get(file__path="a.py").content == "a = 2"


def test_stored_code_holds_no_secrets(code, read_code):
    code["settings.py"] = 'PASSWORD = "correct-horse"\n'
    read_code()
    chunk = RepositoryChunk.objects.get(file__path="settings.py")
    assert "horse" not in chunk.content
    assert "horse" not in chunk.terms


def test_search_stays_inside_one_repository_and_organization(
    team, client_for, make_user, url, code, read_code
):
    read_code()
    other = make_repository(team["owner"].organization, github_id=2)
    other_url = url.replace(str(Repository.objects.get(github_id=1).pk), str(other.pk))
    member = client_for(team["member"].user)
    assert member.post(f"{other_url}search/", {"query": "cart"}, "json").data["results"] == []
    outsider = client_for(make_user("outsider"))
    assert outsider.post(f"{url}search/", {"query": "cart"}, "json").status_code == 404
    assert outsider.post(f"{url}index/").status_code == 404


def test_viewers_can_search_but_not_start_reading(team, client_for, url):
    viewer = client_for(team["viewer"].user)
    assert viewer.post(f"{url}index/").status_code == 403
    assert viewer.post(f"{url}search/", {"query": "x' OR 1=1"}, "json").data["results"] == []
    assert viewer.post(f"{url}search/", {"query": ""}, "json").status_code == 400


def test_a_failure_keeps_the_code_that_was_read_before(code, read_code, monkeypatch):
    read_code()

    def broken(name, sha, target):
        target.write(make_archive({"new.py": "x = 1\n"})[:60])

    monkeypatch.setattr(github, "download_archive", broken)
    repository = read_code()
    assert repository.index_status == IndexStatus.FAILED
    assert "incomplete" in repository.index_error
    assert RepositoryFile.objects.get().path == "shop/cart.py"


def test_an_archive_that_unpacks_too_far_is_refused(read_code, code, monkeypatch):
    monkeypatch.setattr(indexing, "MAX_UNPACKED_BYTES", 1000)
    code["big.txt"] = "x\n" * 5000
    assert read_code().index_error == "This repository is too large to read."
    assert not RepositoryFile.objects.exists()


def test_an_empty_repository_is_ready_with_no_files(read_code, monkeypatch):
    def empty(name, branch):
        raise github.EmptyRepository

    monkeypatch.setattr(github, "get_head_sha", empty)
    repository = read_code()
    assert repository.index_status == IndexStatus.READY
    assert repository.index_stats["files"] == 0


def test_work_in_progress_is_not_started_twice_but_stuck_work_is(shop, read_code):
    requested = timezone.now()
    Repository.objects.update(index_status=IndexStatus.RUNNING, index_requested_at=requested)
    assert read_code().index_status == IndexStatus.RUNNING
    Repository.objects.update(index_requested_at=requested - timedelta(minutes=11))
    assert read_code().index_status == IndexStatus.READY


def test_the_download_sends_no_token_and_has_a_limit(monkeypatch, settings):
    settings.GITHUB_TOKEN = "token"
    seen = {}

    class Connection:
        status = 200

        def __init__(self, host, timeout):
            seen["host"] = host
            self.body = io.BytesIO(gzip.compress(b"code"))

        def request(self, method, target, headers):
            seen.update(target=target, headers=headers)

        def getresponse(self):
            return self

        def read(self, size):
            return self.body.read(size)

        def close(self):
            pass

    monkeypatch.setattr(github, "HTTPSConnection", Connection)
    target = io.BytesIO()
    github.download_archive("acme/shop", "abc123", target)
    assert gzip.decompress(target.getvalue()) == b"code"
    assert seen["host"] == "codeload.github.com"
    assert seen["target"] == "/acme/shop/tar.gz/abc123"
    assert "Authorization" not in seen["headers"]
    monkeypatch.setattr(github, "MAX_ARCHIVE_BYTES", 3)
    with pytest.raises(github.APIException):
        github.download_archive("acme/shop", "abc123", io.BytesIO())
