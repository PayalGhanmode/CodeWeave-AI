import pytest
from django.core.cache import cache
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.organizations.models import OrganizationMembership
from apps.organizations.services import create_organization
from config.celery import app as celery_app

PASSWORD = "correct-horse-battery"


@pytest.fixture(autouse=True)
def isolated_services(settings):
    settings.CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}
    settings.CORS_ALLOWED_ORIGINS = ["http://localhost:5173"]
    settings.SECURE_SSL_REDIRECT = False
    cache.clear()
    previous = celery_app.conf.task_always_eager
    celery_app.conf.task_always_eager = True
    yield
    celery_app.conf.task_always_eager = previous
    cache.clear()


@pytest.fixture
def make_user(db):
    def make(name: str) -> User:
        return User.objects.create_user(f"{name}@example.com", PASSWORD, name=name.title())

    return make


@pytest.fixture
def client_for():
    def make(user: User) -> APIClient:
        client = APIClient()
        client.force_authenticate(user)
        return client

    return make


@pytest.fixture
def team(make_user):
    """An organization with one person in each role, keyed by role name."""
    owner = create_organization(owner=make_user("owner"), name="Acme")
    members = {"owner": owner}
    for role in ("admin", "member", "viewer"):
        members[role] = OrganizationMembership.objects.create(
            organization=owner.organization, user=make_user(role), role=role
        )
    return members
