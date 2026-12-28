import base64
import json

import pytest

from apps.notifications.models import Notification
from apps.repositories import github
from apps.repositories.models import Repository

pytestmark = pytest.mark.django_db


def repository(name="acme/shop", github_id=1, **values):
    return {
        "id": github_id,
        "full_name": name,
        "description": None,
        "owner": {"avatar_url": "https://avatars.githubusercontent.com/u/1"},
        "html_url": f"https://github.com/{name}",
        "language": "Python",
        "default_branch": "main",
        "stargazers_count": 3,
        "open_issues_count": 1,
        "pushed_at": "2026-12-01T10:00:00Z",
        "private": False,
        **values,
    }


class FakeGitHub:
    """Stands in for the network connection, so the real client code runs."""

    def __init__(self):
        self.answers = {}
        self.calls = []

    def __call__(self, host, timeout):
        self.host = host
        return self

    def request(self, method, target, headers):
        self.calls.append(target)
        self.headers = headers
        self.target = target

    def getresponse(self):
        answer = self.answers.get(self.target, (404, {}))
        if isinstance(answer, Exception):
            raise answer
        self.status, self.body, self.extra = (*answer, {})[:3]
        return self

    def read(self, limit):
        return json.dumps(self.body).encode()

    def getheader(self, name, default=None):
        return self.extra.get(name, default)

    def close(self):
        pass


@pytest.fixture
def hub(monkeypatch, settings):
    settings.GITHUB_TOKEN = ""
    fake = FakeGitHub()
    fake.answers["/repos/acme/shop"] = (200, repository())
    monkeypatch.setattr(github, "HTTPSConnection", fake)
    return fake


@pytest.fixture
def url(team):
    return f"/api/v1/organizations/{team['owner'].organization_id}/repositories/"


@pytest.fixture
def connected(team, client_for, url, hub):
    body = {"full_name": "acme/shop", "allows_external_models": True}
    return client_for(team["owner"].user).post(url, body, "json").data


def test_connect_saves_real_details_and_tells_the_team(team, client_for, url, hub):
    response = client_for(team["admin"].user).post(url, {"full_name": "acme/shop"}, "json")
    assert response.status_code == 201
    assert response.data["stars"] == 3
    assert response.data["description"] == ""
    assert response.data["allows_external_models"] is False
    told = set(Notification.objects.values_list("user__name", flat=True))
    assert told == {"Owner", "Member", "Viewer"}


@pytest.mark.parametrize("role", ["member", "viewer"])
def test_only_admins_connect_search_and_disconnect(team, client_for, url, connected, role):
    client = client_for(team[role].user)
    assert client.post(url, {"full_name": "acme/shop"}, "json").status_code == 403
    assert client.get(f"{url}search/?q=shop").status_code == 403
    detail = f"{url}{connected['id']}/"
    assert client.patch(detail, {"allows_external_models": False}, "json").status_code == 403
    assert client.delete(detail).status_code == 403
    assert client.get(detail).status_code == 200


def test_connecting_twice_is_refused(team, client_for, url, connected):
    response = client_for(team["owner"].user).post(url, {"full_name": "acme/shop"}, "json")
    assert response.status_code == 400
    assert list(response.data["error"]["fields"]) == ["full_name"]


@pytest.mark.parametrize("name", ["shop", "a/b/c", "acme/..", "acme/shop?x=1", "../acme"])
def test_strange_names_never_reach_github(team, client_for, url, hub, name):
    response = client_for(team["owner"].user).post(url, {"full_name": name}, "json")
    assert response.status_code == 400
    assert hub.calls == []


def test_private_repositories_are_refused_even_with_a_token(team, client_for, url, hub, settings):
    settings.GITHUB_TOKEN = "token"
    hub.answers["/repos/acme/secret"] = (200, repository("acme/secret", private=True))
    response = client_for(team["owner"].user).post(url, {"full_name": "acme/secret"}, "json")
    assert response.status_code == 404
    assert not Repository.objects.exists()


def test_files_are_closed_once_a_repository_turns_private(
    team, client_for, url, hub, connected, settings, monkeypatch
):
    settings.GITHUB_TOKEN = "token"
    tree = "/repos/acme/shop/git/trees/main?recursive=1"
    hub.answers[tree] = (200, {"tree": [{"path": "a.py", "type": "blob"}], "truncated": False})
    client = client_for(team["viewer"].user)
    assert client.get(f"{url}{connected['id']}/files/").data["files"] == ["a.py"]
    hub.answers["/repos/acme/shop"] = (200, repository(private=True))
    client.post(f"{url}{connected['id']}/sync/")
    monkeypatch.setattr(github, "FRESH_SECONDS", 0)
    github.cache.clear()
    assert client.get(f"{url}{connected['id']}/files/").status_code == 404


def test_other_organizations_cannot_reach_a_repository(make_user, client_for, url, connected):
    client = client_for(make_user("outsider"))
    for path in ("", "files/", "file/?path=a.py", "commits/", "branches/", "pull-requests/"):
        assert client.get(f"{url}{connected['id']}/{path}").status_code == 404
    assert client.get(url).status_code == 404


def test_file_content_and_limits(team, client_for, url, hub, connected):
    client = client_for(team["viewer"].user)
    file = f"{url}{connected['id']}/file/"

    def answer(content: bytes, size=None):
        body = {
            "type": "file",
            "size": len(content) if size is None else size,
            "encoding": "base64",
            "content": base64.b64encode(content).decode(),
        }
        return (200, body)

    contents = "/repos/acme/shop/contents/"
    hub.answers[f"{contents}src/a%20b.py?ref=main"] = answer(b"print('hi')")
    hub.answers[f"{contents}logo.png?ref=main"] = answer(b"\x89PNG\x00\xff")
    hub.answers[f"{contents}big.txt?ref=main"] = answer(b"x", size=10**7)
    assert client.get(file, {"path": "src/a b.py"}).data["content"] == "print('hi')"
    assert client.get(file, {"path": "logo.png"}).data["content"] is None
    assert client.get(file, {"path": "big.txt"}).data["content"] is None
    assert client.get(file, {"path": "../secret"}).status_code == 400


def test_an_older_answer_is_used_when_github_fails(
    team, client_for, url, hub, connected, monkeypatch
):
    monkeypatch.setattr(github, "FRESH_SECONDS", 0)
    branches = "/repos/acme/shop/branches?per_page=100"
    hub.answers[branches] = (200, [{"name": "main"}])
    client = client_for(team["viewer"].user)
    first = client.get(f"{url}{connected['id']}/branches/").data
    hub.answers[branches] = OSError()
    assert client.get(f"{url}{connected['id']}/branches/").data == first


def test_an_empty_repository_fills_up_after_the_first_push(team, client_for, url, hub, connected):
    client = client_for(team["member"].user)
    detail = f"{url}{connected['id']}/"
    branches = "/repos/acme/shop/branches?per_page=100"
    tree = "/repos/acme/shop/git/trees/main?recursive=1"
    hub.answers[branches] = (200, [])
    hub.answers[tree] = hub.answers["/repos/acme/shop/commits?per_page=100"] = (409, {})
    assert client.get(f"{detail}files/").data == {"files": [], "is_truncated": False}
    assert client.get(f"{detail}commits/").data == {"results": []}
    assert client.get(f"{detail}branches/").data == {"results": []}

    hub.answers[branches] = (200, [{"name": "main"}])
    hub.answers[tree] = (200, {"tree": [{"path": "a.py", "type": "blob"}], "truncated": False})
    assert client.get(f"{detail}branches/").data == {"results": []}
    client.post(f"{detail}sync/")
    assert client.get(f"{detail}branches/").data == {"results": ["main"]}
    assert client.get(f"{detail}files/").data["files"] == ["a.py"]


def test_the_request_limit_is_explained(team, client_for, url, hub):
    hub.answers["/repos/acme/shop"] = (403, {}, {"X-RateLimit-Remaining": "0"})
    response = client_for(team["owner"].user).post(url, {"full_name": "acme/shop"}, "json")
    assert response.status_code == 503
    assert response.data["error"]["code"] == "github_limit"


def test_redirects_never_leave_github(team, client_for, url, hub, settings):
    settings.GITHUB_TOKEN = "token"
    moved = {"Location": "https://evil.example/repos/acme/shop"}
    hub.answers["/repos/acme/shop"] = (301, {}, moved)
    response = client_for(team["owner"].user).post(url, {"full_name": "acme/shop"}, "json")
    assert response.status_code == 503
    assert len(hub.calls) == 1


@pytest.mark.parametrize(
    ("text", "target"),
    [
        ("https://github.com/acme/shop/tree/main", "/repos/acme/shop"),
        ("acme/shop.git", "/repos/acme/shop"),
        ("@acme", "/users/acme/repos?sort=pushed&per_page=30"),
        ("online shop", "/search/repositories?q=online+shop+is%3Apublic&per_page=20"),
    ],
)
def test_search_understands_addresses_names_and_words(team, client_for, url, hub, text, target):
    listing = [repository(), repository("acme/hidden", 2, private=True)]
    hub.answers["/users/acme/repos?sort=pushed&per_page=30"] = (200, listing)
    search = "/search/repositories?q=online+shop+is%3Apublic&per_page=20"
    hub.answers[search] = (200, {"items": listing})
    response = client_for(team["owner"].user).get(f"{url}search/", {"q": text})
    assert [item["full_name"] for item in response.data["results"]] == ["acme/shop"]
    assert hub.calls == [target]


def test_sync_refuses_a_name_taken_over_by_someone_else(team, client_for, url, hub, connected):
    client = client_for(team["member"].user)
    hub.answers["/repos/acme/shop"] = (200, repository(stargazers_count=9))
    assert client.post(f"{url}{connected['id']}/sync/").data["stars"] == 9
    hub.answers["/repos/acme/shop"] = (200, repository(github_id=2))
    assert client.post(f"{url}{connected['id']}/sync/").status_code == 404
