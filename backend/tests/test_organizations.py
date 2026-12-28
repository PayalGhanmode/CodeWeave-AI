import pytest

from apps.audit_logs.models import AuditLog
from apps.organizations.models import OrganizationMembership
from apps.organizations.services import create_organization

pytestmark = pytest.mark.django_db
ORGS = "/api/v1/organizations/"


def members_url(team, target=None):
    url = f"{ORGS}{team['owner'].organization_id}/members/"
    return f"{url}{team[target].pk}/" if target else url


def test_list_shows_only_own_organizations(team, make_user, client_for):
    outsider = make_user("outsider")
    create_organization(owner=outsider, name="Other")
    results = client_for(outsider).get(ORGS).data["results"]
    assert [(item["name"], item["role"]) for item in results] == [("Other", "owner")]


def test_create_organization_makes_creator_owner(make_user, client_for):
    response = client_for(make_user("ada")).post(ORGS, {"name": "New team"}, "json")
    assert response.status_code == 201
    assert response.data["role"] == "owner"
    assert response.data["slug"].startswith("new-team-")


def test_outsider_gets_not_found_everywhere(team, make_user, client_for):
    client = client_for(make_user("outsider"))
    assert client.get(members_url(team)).status_code == 404
    body = {"email": "outsider@example.com", "role": "owner"}
    assert client.post(members_url(team), body, "json").status_code == 404
    assert client.patch(members_url(team, "viewer"), {"role": "owner"}, "json").status_code == 404
    assert client.delete(members_url(team, "viewer")).status_code == 404


def test_member_of_another_organization_cannot_be_reached(team, make_user, client_for):
    other = create_organization(owner=make_user("other"), name="Other")
    url = f"{members_url(team)}{other.pk}/"
    client = client_for(team["owner"].user)
    assert client.patch(url, {"role": "viewer"}, "json").status_code == 404
    assert client.delete(url).status_code == 404


@pytest.mark.parametrize("role", ["owner", "admin", "member", "viewer"])
def test_every_role_can_list_members(team, client_for, role):
    response = client_for(team[role].user).get(members_url(team))
    assert len(response.data["results"]) == 4


@pytest.mark.parametrize(
    ("actor", "new_role", "expected"),
    [
        ("owner", "owner", 201),
        ("admin", "admin", 201),
        ("admin", "owner", 403),
        ("member", "viewer", 403),
        ("viewer", "viewer", 403),
    ],
)
def test_add_member_permissions(team, make_user, client_for, actor, new_role, expected):
    make_user("new")
    body = {"email": "new@example.com", "role": new_role}
    response = client_for(team[actor].user).post(members_url(team), body, "json")
    assert response.status_code == expected


@pytest.mark.parametrize("email", ["missing@example.com", "viewer@example.com"])
def test_add_member_rejects_unknown_or_existing(team, client_for, email):
    response = client_for(team["owner"].user).post(members_url(team), {"email": email}, "json")
    assert list(response.data["error"]["fields"]) == ["email"]


@pytest.mark.parametrize(
    ("actor", "target", "role", "expected"),
    [
        ("owner", "member", "admin", 200),
        ("admin", "viewer", "member", 200),
        ("admin", "admin", "owner", 403),
        ("admin", "owner", "viewer", 403),
        ("member", "member", "admin", 403),
        ("owner", "owner", "admin", 409),
    ],
)
def test_change_role_permissions(team, client_for, actor, target, role, expected):
    before = team[target].role
    response = client_for(team[actor].user).patch(members_url(team, target), {"role": role}, "json")
    assert response.status_code == expected
    team[target].refresh_from_db()
    assert team[target].role == (role if expected == 200 else before)


@pytest.mark.parametrize(
    ("actor", "target", "expected"),
    [
        ("owner", "admin", 204),
        ("admin", "member", 204),
        ("admin", "owner", 403),
        ("member", "viewer", 403),
        ("viewer", "viewer", 204),
        ("owner", "owner", 409),
    ],
)
def test_remove_member_permissions(team, client_for, actor, target, expected):
    response = client_for(team[actor].user).delete(members_url(team, target))
    assert response.status_code == expected
    exists = OrganizationMembership.objects.filter(pk=team[target].pk).exists()
    assert exists == (expected != 204)


def test_owner_can_step_down_when_another_owner_exists(team, client_for):
    OrganizationMembership.objects.filter(pk=team["admin"].pk).update(role="owner")
    response = client_for(team["owner"].user).patch(
        members_url(team, "owner"), {"role": "member"}, "json"
    )
    assert response.status_code == 200


def test_member_changes_are_audited(team, client_for):
    client_for(team["owner"].user).delete(members_url(team, "viewer"))
    entry = AuditLog.objects.get(action="organization.member_removed")
    assert entry.actor_id == team["owner"].user_id
    assert entry.metadata["user_id"] == str(team["viewer"].user_id)
