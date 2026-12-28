import re
from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import RefreshSession, User
from apps.audit_logs.models import AuditLog
from apps.organizations.models import OrganizationMembership
from tests.conftest import PASSWORD

pytestmark = pytest.mark.django_db
AUTH = "/api/v1/auth"
COOKIE = "cw_refresh"


def login(client: APIClient, email="ada@example.com", password=PASSWORD, **extra):
    return client.post(f"{AUTH}/login/", {"email": email, "password": password}, "json", **extra)


@pytest.fixture
def ada(make_user):
    return make_user("ada")


@pytest.fixture
def signed_in(ada):
    client = APIClient()
    assert login(client).status_code == 200
    return client


def refresh(client, token=None):
    if token is not None:
        client.cookies[COOKIE] = token
    return client.post(f"{AUTH}/refresh/")


def test_register_creates_workspace_and_signs_in():
    client = APIClient()
    body = {"email": "Ada@Example.com", "name": "Ada", "password": PASSWORD}
    response = client.post(f"{AUTH}/register/", body, "json")
    assert response.status_code == 201
    assert response.data["user"]["email"] == "ada@example.com"
    assert "refresh" not in response.data
    assert OrganizationMembership.objects.get().role == "owner"

    client.credentials(HTTP_AUTHORIZATION=f"Bearer {response.data['access']}")
    assert client.get(f"{AUTH}/me/").data["name"] == "Ada"


@pytest.mark.parametrize(
    ("change", "field"),
    [
        ({"email": "ADA@example.com"}, "email"),
        ({"password": "short"}, "password"),
        ({"password": "1234567890123"}, "password"),
        ({"email": "nope"}, "email"),
        ({"name": ""}, "name"),
    ],
)
def test_register_rejects_bad_input(ada, change, field):
    body = {"email": "new@example.com", "name": "New", "password": PASSWORD} | change
    response = APIClient().post(f"{AUTH}/register/", body, "json")
    assert response.status_code == 400
    assert response.data["error"]["code"] == "validation_error"
    assert list(response.data["error"]["fields"]) == [field]
    assert User.objects.count() == 1


def test_login_sets_protected_cookie(ada, settings):
    settings.SECURE_COOKIES = True
    cookie = login(APIClient()).cookies[COOKIE]
    assert cookie["httponly"] and cookie["secure"]
    assert cookie["samesite"] == "Lax"
    assert cookie["path"] == "/api/v1/auth/"


def test_login_failure_does_not_reveal_whether_account_exists(ada):
    wrong = login(APIClient(), password="wrong-password")
    unknown = login(APIClient(), email="nobody@example.com")
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.data["error"]["message"] == unknown.data["error"]["message"]


def test_inactive_user_cannot_log_in(ada):
    User.objects.update(is_active=False)
    assert login(APIClient()).status_code == 401


def test_login_is_rate_limited(ada):
    client = APIClient()
    codes = [login(client, password="wrong-password").status_code for _ in range(11)]
    assert codes == [401] * 10 + [429]


def test_foreign_origin_is_rejected(ada):
    assert login(APIClient(), HTTP_ORIGIN="https://evil.example").status_code == 403
    assert login(APIClient(), HTTP_ORIGIN="http://localhost:5173").status_code == 200


def test_me_requires_access_token(signed_in):
    assert signed_in.get(f"{AUTH}/me/").status_code == 401


def test_refresh_token_is_not_accepted_as_access_token(signed_in):
    signed_in.credentials(HTTP_AUTHORIZATION=f"Bearer {signed_in.cookies[COOKIE].value}")
    assert signed_in.get(f"{AUTH}/me/").status_code == 401


def test_refresh_rotates_token(signed_in):
    first = signed_in.cookies[COOKIE].value
    response = refresh(signed_in)
    assert response.status_code == 200
    assert response.cookies[COOKIE].value != first


def test_simultaneous_refresh_is_tolerated_without_a_second_rotation(signed_in):
    first = signed_in.cookies[COOKIE].value
    newest = refresh(signed_in).cookies[COOKIE].value
    late = refresh(signed_in, first)
    assert late.status_code == 200
    assert COOKIE not in late.cookies
    assert refresh(signed_in, newest).status_code == 200


def test_reused_token_revokes_the_session(signed_in):
    first = signed_in.cookies[COOKIE].value
    newest = refresh(signed_in).cookies[COOKIE].value
    RefreshSession.objects.update(rotated_at=timezone.now() - timedelta(seconds=11))
    assert refresh(signed_in, first).status_code == 401
    assert refresh(signed_in, newest).status_code == 401
    assert AuditLog.objects.filter(action="auth.refresh_reuse_detected").count() == 1


@pytest.mark.parametrize("token", ["", "garbage"])
def test_refresh_rejects_bad_token(db, token):
    assert refresh(APIClient(), token).status_code == 401


def test_logout_ends_only_this_session(signed_in):
    other = APIClient()
    login(other)
    token = signed_in.cookies[COOKIE].value
    assert signed_in.post(f"{AUTH}/logout/").status_code == 204
    assert refresh(signed_in, token).status_code == 401
    assert refresh(other).status_code == 200


def test_profile_update_cannot_change_email(ada, client_for):
    response = client_for(ada).patch(
        f"{AUTH}/me/", {"name": "Ada L", "email": "x@example.com"}, "json"
    )
    assert response.status_code == 200
    ada.refresh_from_db()
    assert (ada.name, ada.email) == ("Ada L", "ada@example.com")


def test_password_reset_flow(signed_in, mailoutbox, django_capture_on_commit_callbacks):
    with django_capture_on_commit_callbacks(execute=True):
        response = APIClient().post(
            f"{AUTH}/password/forgot/", {"email": "ada@example.com"}, "json"
        )
    assert response.status_code == 202
    uid, token = re.search(r"#uid=(\S+)&token=(\S+)", mailoutbox[0].body).groups()

    body = {"uid": uid, "token": token, "password": "a-brand-new-secret"}
    weak = APIClient().post(f"{AUTH}/password/reset/", body | {"password": "short"}, "json")
    assert list(weak.data["error"]["fields"]) == ["password"]
    assert APIClient().post(f"{AUTH}/password/reset/", body, "json").status_code == 204

    assert refresh(signed_in).status_code == 401
    assert login(APIClient()).status_code == 401
    assert login(APIClient(), password="a-brand-new-secret").status_code == 200
    again = APIClient().post(f"{AUTH}/password/reset/", body, "json")
    assert list(again.data["error"]["fields"]) == ["token"]


def test_password_reset_hides_unknown_email(db, mailoutbox, django_capture_on_commit_callbacks):
    with django_capture_on_commit_callbacks(execute=True):
        response = APIClient().post(
            f"{AUTH}/password/forgot/", {"email": "nobody@example.com"}, "json"
        )
    assert response.status_code == 202
    assert mailoutbox == []


@pytest.mark.parametrize("uid", ["bad", "%%%", "MTIz"])
def test_password_reset_rejects_malformed_link(db, uid):
    body = {"uid": uid, "token": "x-y", "password": "a-brand-new-secret"}
    assert APIClient().post(f"{AUTH}/password/reset/", body, "json").status_code == 400
