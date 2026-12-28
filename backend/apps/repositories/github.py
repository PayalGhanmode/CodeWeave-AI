"""Read-only access to public repositories on GitHub.

Private repositories need the GitHub App. Until it exists they are always refused, even when the
server's own token could read them.
"""

import base64
import binascii
import hashlib
import json
import logging
import math
import time
from collections.abc import Callable
from http.client import HTTPException, HTTPSConnection
from typing import IO, Any
from urllib.parse import quote, urlencode, urlsplit

from django.conf import settings
from django.core.cache import cache
from rest_framework.exceptions import APIException, NotFound

logger = logging.getLogger(__name__)

HOST = "api.github.com"
ARCHIVE_HOST = "codeload.github.com"
MAX_ARCHIVE_BYTES = 80 * 1024 * 1024
FRESH_SECONDS = 15 * 60
KEEP_SECONDS = 2 * 60 * 60
MAX_RESPONSE_BYTES = 12 * 1024 * 1024
MAX_FILES = 5000
MAX_FILE_BYTES = 400 * 1024
NOT_FOUND = "GitHub has no public repository or file at this address."


class GitHubUnavailable(APIException):
    status_code = 503
    default_code = "github_unavailable"
    default_detail = "GitHub is not responding. Try again in a moment."


class EmptyRepository(NotFound):
    default_detail = "This repository is empty."


def _request(target: str, redirects: int = 2) -> Any:
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "codeweave",
        "X-GitHub-Api-Version": "2022-11-28",
    }
    if settings.GITHUB_TOKEN:
        headers["Authorization"] = f"Bearer {settings.GITHUB_TOKEN}"
    connection = HTTPSConnection(HOST, timeout=10)
    try:
        connection.request("GET", target, headers=headers)
        response = connection.getresponse()
        body = response.read(MAX_RESPONSE_BYTES + 1)
    except (OSError, HTTPException) as error:
        logger.warning("GitHub request failed: %s", type(error).__name__)
        raise GitHubUnavailable from error
    finally:
        connection.close()

    # Renamed repositories redirect. The token must never follow one to another host.
    if response.status in {301, 302, 307, 308} and redirects:
        location = urlsplit(response.getheader("Location", ""))
        if location.netloc == HOST:
            query = f"?{location.query}" if location.query else ""
            return _request(f"{location.path}{query}", redirects - 1)
    if response.status == 409:
        raise EmptyRepository
    if response.status in {404, 422, 451}:
        raise NotFound(NOT_FOUND)
    if response.status in {403, 429}:
        raise _limit_error(response)
    if response.status != 200 or len(body) > MAX_RESPONSE_BYTES:
        logger.warning("GitHub answered with status %s", response.status)
        raise GitHubUnavailable
    try:
        return json.loads(body)
    except ValueError as error:
        raise GitHubUnavailable from error


def _limit_error(response) -> GitHubUnavailable:
    if response.getheader("X-RateLimit-Remaining") != "0":
        return GitHubUnavailable("GitHub refused the request for now. Try again in a minute.")
    seconds = float(response.getheader("X-RateLimit-Reset") or 0) - time.time()
    minutes = max(1, math.ceil(seconds / 60))
    hint = "" if settings.GITHUB_TOKEN else " Adding GITHUB_TOKEN to .env raises the limit."
    return GitHubUnavailable(
        f"GitHub's request limit is used up. Try again in {minutes} min.{hint}",
        code="github_limit",
    )


def _get(
    target: str, pick: Callable[[Any], Any], *, is_fresh: bool = False, synced_at: float = 0
) -> Any:
    """Caches only the picked parts. An older answer is better than none when GitHub fails."""
    key = f"github:{hashlib.sha256(target.encode()).hexdigest()}"
    entry = cache.get(key)
    if entry and not is_fresh:
        read_at = entry["until"] - FRESH_SECONDS
        if entry["until"] > time.time() and read_at >= synced_at:
            return entry["data"]
    try:
        data = pick(_request(target))
    except GitHubUnavailable:
        if entry and not is_fresh:
            return entry["data"]
        raise
    except NotFound:
        cache.delete(key)
        raise
    cache.set(key, {"until": time.time() + FRESH_SECONDS, "data": data}, KEEP_SECONDS)
    return data


def _repository(data: dict) -> dict:
    return {
        "github_id": data["id"],
        "full_name": data["full_name"],
        "description": (data["description"] or "")[:500],
        "avatar_url": data["owner"]["avatar_url"],
        "html_url": data["html_url"],
        "language": data["language"] or "",
        "default_branch": data["default_branch"],
        "stars": data["stargazers_count"],
        "open_issues": data["open_issues_count"],
        "pushed_at": data["pushed_at"],
        "is_private": data["private"],
    }


def _public(items: list[dict]) -> list[dict]:
    return [_repository(item) for item in items if not item["private"]]


def get_repository(full_name: str, *, is_fresh: bool = False) -> dict:
    data = _get(f"/repos/{quote(full_name)}", _repository, is_fresh=is_fresh)
    if data["is_private"]:
        raise NotFound(NOT_FOUND)
    return data


def list_owner_repositories(owner: str) -> list[dict]:
    query = urlencode({"sort": "pushed", "per_page": 30})
    return _get(f"/users/{quote(owner, safe='')}/repos?{query}", _public)


def search_repositories(text: str) -> list[dict]:
    query = urlencode({"q": f"{text} is:public", "per_page": 20})
    return _get(f"/search/repositories?{query}", lambda data: _public(data["items"]))


def _sync_key(full_name: str) -> str:
    return f"github-synced:{hashlib.sha256(full_name.lower().encode()).hexdigest()}"


def mark_synced(full_name: str) -> None:
    """Files, commits and the rest are read again the next time someone looks at them."""
    cache.set(_sync_key(full_name), time.time(), KEEP_SECONDS)


def _read(full_name: str, path: str, pick: Callable[[Any], Any]) -> Any:
    """A repository can turn private later. Only a token could still read it, so check then."""
    if settings.GITHUB_TOKEN:
        get_repository(full_name)
    synced_at = cache.get(_sync_key(full_name), 0)
    return _get(f"/repos/{quote(full_name)}/{path}", pick, synced_at=synced_at)


def list_branches(full_name: str) -> list[str]:
    return _read(full_name, "branches?per_page=100", lambda data: [item["name"] for item in data])


def get_head_sha(full_name: str, branch: str) -> str:
    get_repository(full_name, is_fresh=True)
    return _request(f"/repos/{quote(full_name)}/git/ref/heads/{quote(branch)}")["object"]["sha"]


def download_archive(full_name: str, sha: str, target: IO[bytes]) -> None:
    """Sends no token, so this can only ever read public code."""
    connection = HTTPSConnection(ARCHIVE_HOST, timeout=30)
    try:
        path = f"/{quote(full_name)}/tar.gz/{quote(sha)}"
        connection.request("GET", path, headers={"User-Agent": "codeweave"})
        response = connection.getresponse()
        if response.status == 404:
            raise NotFound(NOT_FOUND)
        if response.status != 200:
            logger.warning("GitHub archive answered with status %s", response.status)
            raise GitHubUnavailable
        size = 0
        while part := response.read(256 * 1024):
            size += len(part)
            if size > MAX_ARCHIVE_BYTES:
                raise APIException("This repository is too large to read.")
            target.write(part)
    except (OSError, HTTPException) as error:
        logger.warning("GitHub download failed: %s", type(error).__name__)
        raise GitHubUnavailable from error
    finally:
        connection.close()


def list_files(full_name: str, ref: str) -> dict:
    def pick(data: dict) -> dict:
        files = [item["path"] for item in data["tree"] if item["type"] == "blob"]
        return {
            "files": files[:MAX_FILES],
            "is_truncated": data["truncated"] or len(files) > MAX_FILES,
        }

    try:
        return _read(full_name, f"git/trees/{quote(ref, safe='')}?recursive=1", pick)
    except EmptyRepository:
        return {"files": [], "is_truncated": False}


def get_file(full_name: str, path: str, ref: str) -> dict:
    def pick(data: Any) -> dict:
        if not isinstance(data, dict) or data.get("type") != "file":
            raise NotFound("This path is not a file.")
        return {"path": path, "size": data["size"], "content": _decode(data)}

    return _read(full_name, f"contents/{quote(path)}?{urlencode({'ref': ref})}", pick)


def _decode(data: dict) -> str | None:
    """Returns None for files that are too large or are not text."""
    if data["size"] > MAX_FILE_BYTES or data.get("encoding") != "base64":
        return None
    try:
        text = base64.b64decode(data["content"]).decode()
    except (binascii.Error, UnicodeDecodeError):
        return None
    return None if "\0" in text else text


def list_commits(full_name: str) -> list[dict]:
    def pick(data: list[dict]) -> list[dict]:
        return [
            {
                "sha": item["sha"],
                "message": item["commit"]["message"].split("\n", 1)[0][:200],
                "author": (item["commit"]["author"] or {}).get("name", "Unknown"),
                "avatar_url": (item["author"] or {}).get("avatar_url", ""),
                "at": item["commit"]["committer"]["date"],
                "html_url": item["html_url"],
            }
            for item in data
        ]

    try:
        return _read(full_name, "commits?per_page=100", pick)
    except EmptyRepository:
        return []


def list_pull_requests(full_name: str) -> list[dict]:
    def pick(data: list[dict]) -> list[dict]:
        return [
            {
                "number": item["number"],
                "title": item["title"],
                "author": (item["user"] or {}).get("login", "Unknown"),
                "avatar_url": (item["user"] or {}).get("avatar_url", ""),
                "branch": item["head"]["ref"],
                "status": "merged" if item["merged_at"] else item["state"],
                "is_draft": bool(item.get("draft")),
                "created_at": item["created_at"],
                "html_url": item["html_url"],
            }
            for item in data
        ]

    return _read(full_name, "pulls?state=all&per_page=30", pick)
