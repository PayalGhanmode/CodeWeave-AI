"""Puts an approved change on GitHub: a branch, one commit and a pull request.

Every step can be repeated. It never force-pushes, merges or deletes anything, and it only writes
to the default branch when the repository is still empty.
"""

import base64
import json
import logging
from http.client import HTTPException, HTTPSConnection
from urllib.parse import quote, urlencode

from django.conf import settings

logger = logging.getLogger(__name__)

HOST = "api.github.com"
MAX_ANSWER_BYTES = 12 * 1024 * 1024
FIRST_COMMIT = "Start the repository with CodeWeave"


class PublishFailed(Exception):
    """The message is shown to people."""


def is_available() -> bool:
    """One key for the whole server is only safe on a private, local installation."""
    return bool(settings.GITHUB_PUBLISH_TOKEN) and settings.DEBUG


def publish(
    *,
    full_name: str,
    base_branch: str,
    base_sha: str,
    branch: str,
    files: dict[str, str],
    title: str,
    body: str,
) -> str:
    """Returns the address of the pull request."""
    if not is_available():
        raise PublishFailed("This server has no key that may write to GitHub.")
    api = _Api(f"/repos/{quote(full_name)}")
    if not base_sha:
        base_sha = _start_empty_repository(api, full_name, base_branch)
    if api.find(f"/git/ref/heads/{quote(branch)}") is None:
        commit = _commit(api, base_sha, files, title)
        api.send("POST", "/git/refs", {"ref": f"refs/heads/{branch}", "sha": commit})

    owner = full_name.partition("/")[0]
    query = urlencode({"head": f"{owner}:{branch}", "state": "all"})
    if existing := api.find(f"/pulls?{query}"):
        return existing[0]["html_url"]
    request = {"title": title, "head": branch, "base": base_branch, "body": body}
    return api.send("POST", "/pulls", request)["html_url"]


def pull_request_state(full_name: str, url: str) -> str:
    """One of open, merged or closed."""
    if not is_available():
        raise PublishFailed("This server has no key for GitHub.")
    number = int(url.rpartition("/")[2])
    answer = _Api(f"/repos/{quote(full_name)}").send("GET", f"/pulls/{number}")
    return "merged" if answer["merged"] else answer["state"]


def _start_empty_repository(api: "_Api", full_name: str, branch: str) -> str:
    """A pull request needs something to compare with, so the first commit adds a README."""
    ref = api.find(f"/git/ref/heads/{quote(branch)}")
    if ref is None:
        name = full_name.partition("/")[2]
        content = base64.b64encode(f"# {name}\n".encode()).decode()
        answer = api.send(
            "PUT", "/contents/README.md", {"message": FIRST_COMMIT, "content": content}
        )
        return answer["commit"]["sha"]
    sha = ref["object"]["sha"]
    if api.send("GET", f"/git/commits/{sha}")["message"] != FIRST_COMMIT:
        raise PublishFailed(
            "The repository was empty when the agents started, and has files now. "
            "Ask for changes, so that they start again from the new files."
        )
    return sha


def _commit(api: "_Api", base_sha: str, files: dict[str, str], message: str) -> str:
    base_tree = api.send("GET", f"/git/commits/{base_sha}")["tree"]["sha"]
    listed = api.send("GET", f"/git/trees/{base_tree}?recursive=1")["tree"]
    # Keeps scripts executable.
    modes = {item["path"]: item["mode"] for item in listed if item["type"] == "blob"}
    entries = [
        {"path": path, "mode": modes.get(path, "100644"), "type": "blob", "content": text}
        for path, text in files.items()
    ]
    tree = api.send("POST", "/git/trees", {"base_tree": base_tree, "tree": entries})["sha"]
    commit = {"message": message, "tree": tree, "parents": [base_sha]}
    return api.send("POST", "/git/commits", commit)["sha"]


class _Api:
    def __init__(self, base: str):
        self._base = base

    def find(self, path: str):
        """Returns None when it does not exist. An empty repository answers with 409."""
        status, data = self._call("GET", path, None)
        return None if status in {404, 409} else self._checked(status, data)

    def send(self, method: str, path: str, body: dict | None = None):
        return self._checked(*self._call(method, path, body))

    def _checked(self, status: int, data):
        if 200 <= status < 300:
            return data
        logger.warning("GitHub refused to publish with status %s", status)
        if status in {401, 403, 404}:
            raise PublishFailed(
                "GitHub refused the key. It needs access to this repository, with write "
                "permission for Contents and Pull requests."
            )
        message = data.get("message", "") if isinstance(data, dict) else ""
        raise PublishFailed(f"GitHub did not accept the change. {message}"[:300].strip())

    def _call(self, method: str, path: str, body: dict | None):
        headers = {
            "Accept": "application/vnd.github+json",
            "Authorization": f"Bearer {settings.GITHUB_PUBLISH_TOKEN}",
            "Content-Type": "application/json",
            "User-Agent": "codeweave",
            "X-GitHub-Api-Version": "2022-11-28",
        }
        connection = HTTPSConnection(HOST, timeout=30)
        try:
            data = json.dumps(body).encode() if body is not None else None
            connection.request(method, self._base + path, data, headers)
            response = connection.getresponse()
            return response.status, json.loads(response.read(MAX_ANSWER_BYTES) or b"{}")
        except (OSError, HTTPException, ValueError) as error:
            logger.warning("Publishing failed: %s", type(error).__name__)
            raise PublishFailed("GitHub is not responding. Try again in a moment.") from error
        finally:
            connection.close()
