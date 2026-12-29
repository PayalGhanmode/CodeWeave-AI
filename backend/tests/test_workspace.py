"""Tasks, activity, notifications and settings."""

import pytest
from django.utils import timezone

from apps.organizations.services import create_organization
from apps.repositories import github
from apps.repositories.models import Repository
from apps.workflows.models import Workflow

pytestmark = pytest.mark.django_db


def make_repository(organization_id, **values):
    defaults = {
        "github_id": 1,
        "full_name": "acme/shop",
        "avatar_url": "https://avatars.githubusercontent.com/u/1",
        "html_url": "https://github.com/acme/shop",
        "default_branch": "main",
        "stars": 0,
        "open_issues": 0,
        "synced_at": timezone.now(),
        "allows_external_models": True,
    }
    return Repository.objects.create(organization_id=organization_id, **{**defaults, **values})


@pytest.fixture
def repository(team):
    return make_repository(team["owner"].organization_id)


@pytest.fixture
def base(team):
    return f"/api/v1/organizations/{team['owner'].organization_id}/"


def task(repository, **values):
    return {
        "title": "Add search",
        "description": "Let customers search products by name.",
        "repository_id": str(repository.pk),
        "target_branch": "main",
        **values,
    }


@pytest.mark.parametrize(
    ("role", "expected"), [("owner", 201), ("admin", 201), ("member", 201), ("viewer", 403)]
)
def test_create_task_permissions(team, client_for, base, repository, role, expected):
    response = client_for(team[role].user).post(f"{base}workflows/", task(repository), "json")
    assert response.status_code == expected


def test_a_task_waits_in_the_queue_with_its_own_number(team, client_for, base, repository):
    client = client_for(team["member"].user)
    first = client.post(f"{base}workflows/", task(repository), "json").data
    second = client.post(f"{base}workflows/", task(repository), "json").data
    assert (first["status"], first["number"], second["number"]) == ("queued", 1, 2)
    assert first["created_by"] == "Member"
    listed = client.get(f"{base}workflows/").data["results"]
    assert [item["number"] for item in listed] == [2, 1]
    assert client.get(f"{base}workflows/{first['id']}/").data["repository_name"] == "acme/shop"


def test_task_needs_permission_to_send_code_to_models(team, client_for, base, repository):
    repository.allows_external_models = False
    repository.save()
    response = client_for(team["owner"].user).post(f"{base}workflows/", task(repository), "json")
    assert response.status_code == 409
    assert not Workflow.objects.exists()


def test_task_rejects_foreign_repositories_and_unknown_branches(
    team, make_user, client_for, base, repository, monkeypatch
):
    monkeypatch.setattr(github, "list_branches", lambda name: ["main", "next"])
    other = create_organization(owner=make_user("other"), name="Other")
    foreign = make_repository(other.organization_id)
    client = client_for(team["owner"].user)
    for body, field in [
        (task(foreign), "repository_id"),
        (task(repository, target_branch="nope"), "target_branch"),
        (task(repository, description="Too short"), "description"),
    ]:
        response = client.post(f"{base}workflows/", body, "json")
        assert list(response.data["error"]["fields"]) == [field]
    body = task(repository, target_branch="next")
    assert client.post(f"{base}workflows/", body, "json").status_code == 201


def test_cancel_once_and_only_by_members(team, make_user, client_for, base, repository):
    created = client_for(team["member"].user).post(f"{base}workflows/", task(repository), "json")
    url = f"{base}workflows/{created.data['id']}/cancel/"
    assert client_for(make_user("outsider")).post(url).status_code == 404
    assert client_for(team["viewer"].user).post(url).status_code == 403
    done = client_for(team["admin"].user).post(url)
    assert done.data["status"] == "cancelled"
    assert done.data["finished_at"]
    assert client_for(team["admin"].user).post(url).status_code == 409


def test_a_task_is_deleted_by_its_creator_or_an_admin(
    team, make_user, client_for, base, repository
):
    member = client_for(team["member"].user)
    admin = client_for(team["admin"].user)
    own = (
        f"{base}workflows/{member.post(f'{base}workflows/', task(repository), 'json').data['id']}/"
    )
    other = (
        f"{base}workflows/{admin.post(f'{base}workflows/', task(repository), 'json').data['id']}/"
    )
    assert client_for(make_user("outsider")).delete(own).status_code == 404
    assert client_for(team["viewer"].user).delete(own).status_code == 403
    assert member.delete(other).status_code == 403

    Workflow.objects.update(status="running")
    assert admin.delete(own).status_code == 409
    Workflow.objects.update(status="completed")
    assert member.delete(own).status_code == 204
    assert member.get(own).status_code == 404
    assert member.get(other).status_code == 200
    received = client_for(team["viewer"].user).get("/api/v1/notifications/").data["results"]
    assert len(received) == 1
    latest = member.get(f"{base}activity/").data["results"][0]
    assert (latest["action"], latest["name"]) == ("workflow.deleted", "Add search")
    assert admin.delete(other).status_code == 204


def test_activity_and_notifications_follow_a_task(team, client_for, base, repository):
    client_for(team["member"].user).post(f"{base}workflows/", task(repository), "json")
    viewer = client_for(team["viewer"].user)
    latest = viewer.get(f"{base}activity/").data["results"][0]
    assert (latest["action"], latest["actor_name"], latest["name"]) == (
        "workflow.created",
        "Member",
        "Add search",
    )
    own = client_for(team["member"].user).get("/api/v1/notifications/").data["results"]
    assert own == []
    received = viewer.get("/api/v1/notifications/").data["results"]
    assert [item["title"] for item in received] == ["New task"]
    assert viewer.post("/api/v1/notifications/read/").status_code == 204
    assert viewer.get("/api/v1/notifications/").data["results"][0]["read_at"]
    # The owner's copy stays unread.
    owner = client_for(team["owner"].user)
    assert owner.get("/api/v1/notifications/").data["results"][0]["read_at"] is None


def test_former_members_lose_sight_of_notifications(team, client_for, base, repository):
    client_for(team["owner"].user).post(f"{base}workflows/", task(repository), "json")
    team["viewer"].delete()
    client = client_for(team["viewer"].user)
    assert client.get("/api/v1/notifications/").data["results"] == []
    assert client.get(f"{base}activity/").status_code == 404


def test_adding_a_member_tells_them(team, make_user, client_for, base):
    new = make_user("new")
    client_for(team["owner"].user).post(f"{base}members/", {"email": new.email}, "json")
    received = client_for(new).get("/api/v1/notifications/").data["results"]
    assert received[0]["text"] == "Owner added you to Acme as member."


def test_model_settings_are_saved_by_admins(team, client_for, base):
    url = f"{base}settings/models/"
    owner = client_for(team["owner"].user)
    assert owner.get(url).data["primary_model"] == "gemini-3.8-flash"
    assert owner.patch(url, {"token_budget": 250_000}, "json").data["token_budget"] == 250_000
    assert client_for(team["viewer"].user).get(url).data["token_budget"] == 250_000
    assert client_for(team["member"].user).patch(url, {}, "json").status_code == 403
    same = {"fallback_model": "gemini-3.8-flash"}
    assert owner.patch(url, same, "json").status_code == 400
    assert owner.patch(url, {"primary_model": "unknown"}, "json").status_code == 400


def test_checking_agents_cannot_be_switched_off(team, client_for, base):
    url = f"{base}settings/agents/"
    owner = client_for(team["owner"].user)
    assert len(owner.get(url).data["results"]) == 8
    off = {"is_enabled": False}
    assert owner.patch(f"{url}security/", off, "json").status_code == 400
    assert owner.patch(f"{url}documentation/", off, "json").data["is_enabled"] is False
    assert owner.patch(f"{url}testing/", {"max_steps": 30}, "json").data["max_steps"] == 30
    assert owner.patch(f"{url}unknown/", off, "json").status_code == 404
    assert client_for(team["member"].user).patch(f"{url}testing/", {}, "json").status_code == 403


def test_mcp_servers_start_off_and_need_https(team, client_for, base):
    url = f"{base}settings/mcp-servers/"
    owner = client_for(team["owner"].user)
    server = {"name": "Tools", "endpoint": "https://tools.example.com/mcp", "is_enabled": True}
    added = owner.post(url, server, "json")
    assert (added.status_code, added.data["is_enabled"]) == (201, False)
    assert owner.post(url, server, "json").status_code == 400
    for endpoint in ("http://tools.example.com", "https://user:pass@tools.example.com"):
        body = {"name": "Other", "endpoint": endpoint}
        assert owner.post(url, body, "json").status_code == 400
    detail = f"{url}{added.data['id']}/"
    assert client_for(team["member"].user).delete(detail).status_code == 403
    assert owner.patch(detail, {"is_enabled": True}, "json").data["is_enabled"] is True
    assert owner.delete(detail).status_code == 204
    assert owner.get(url).data["results"] == []
