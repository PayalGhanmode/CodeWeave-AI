import re
from datetime import timedelta
from uuid import UUID

from django.db import IntegrityError, transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework.exceptions import NotFound, ValidationError

from apps.audit_logs import services as audit
from apps.notifications import services as notifications
from apps.organizations.models import Role
from apps.organizations.services import get_membership, require_role
from apps.repositories import github
from apps.repositories.models import IndexStatus, Repository
from apps.repositories.serializers import GITHUB_NAME
from apps.repositories.tasks import index_repository

OWNER_NAME = re.compile(r"^@?[A-Za-z0-9-]{1,39}$")
# After this long, a worker that stopped halfway no longer blocks a new attempt.
INDEX_GIVES_UP_AFTER = timedelta(minutes=10)
SYNCED_FIELDS = [
    "github_id",
    "full_name",
    "description",
    "avatar_url",
    "html_url",
    "language",
    "default_branch",
    "stars",
    "open_issues",
    "pushed_at",
]


def get_repository(user, organization_id: UUID, repository_id: UUID) -> Repository:
    get_membership(user, organization_id)
    repository = Repository.objects.filter(
        organization_id=organization_id, pk=repository_id
    ).first()
    if repository is None:
        raise NotFound
    return repository


def search(text: str) -> list[dict]:
    """Accepts a GitHub address, an owner/name, a user name or plain words."""
    text = text.strip()
    name = re.sub(r"^(https?://)?(www\.)?github\.com/", "", text).removesuffix(".git").strip("/")
    name = "/".join(name.split("/")[:2])
    if GITHUB_NAME.match(name):
        try:
            return [github.get_repository(name)]
        except NotFound:
            return []
    if OWNER_NAME.match(name):
        try:
            owned = github.list_owner_repositories(name.removeprefix("@"))
        except NotFound:
            owned = []
        if owned:
            return owned
    return github.search_repositories(text)


def connect(
    *, user, organization_id: UUID, full_name: str, allows_external_models: bool
) -> Repository:
    actor = require_role(user, organization_id, Role.ADMIN)
    data = github.get_repository(full_name)
    values = {name: data[name] for name in SYNCED_FIELDS}
    try:
        with transaction.atomic():
            repository = Repository.objects.create(
                organization_id=organization_id,
                allows_external_models=allows_external_models,
                synced_at=timezone.now(),
                **values,
            )
            _audit("repository.connected", actor, repository)
            _queue_index(repository)
            notifications.notify_team(
                actor,
                title="Repository connected",
                text=f"{user.name} connected {repository.full_name}.",
                link=f"/app/repositories/{repository.pk}",
            )
    except IntegrityError as error:
        raise ValidationError({"full_name": ["This repository is already connected."]}) from error
    repository.refresh_from_db()
    return repository


def sync(*, user, organization_id: UUID, repository_id: UUID) -> Repository:
    require_role(user, organization_id, Role.MEMBER)
    repository = get_repository(user, organization_id, repository_id)
    data = github.get_repository(repository.full_name, is_fresh=True)
    if data["github_id"] != repository.github_id:
        raise NotFound("This name now belongs to a different repository.")
    for name in SYNCED_FIELDS:
        setattr(repository, name, data[name])
    repository.synced_at = timezone.now()
    github.mark_synced(repository.full_name)
    repository.save(update_fields=[*SYNCED_FIELDS, "synced_at", "updated_at"])
    _queue_index(repository)
    repository.refresh_from_db()
    return repository


def request_index(*, user, organization_id: UUID, repository_id: UUID) -> Repository:
    require_role(user, organization_id, Role.MEMBER)
    repository = get_repository(user, organization_id, repository_id)
    _queue_index(repository)
    repository.refresh_from_db()
    return repository


def _queue_index(repository: Repository) -> None:
    """Does nothing while the code is already being read."""
    now = timezone.now()
    is_idle = ~Q(index_status__in=[IndexStatus.QUEUED, IndexStatus.RUNNING])
    is_stuck = Q(index_requested_at__lt=now - INDEX_GIVES_UP_AFTER)
    is_queued = Repository.objects.filter(is_idle | is_stuck, pk=repository.pk).update(
        index_status=IndexStatus.QUEUED, index_requested_at=now, index_error=""
    )
    if is_queued:
        # Robust: connecting still succeeds when the queue is down, and can be repeated later.
        transaction.on_commit(lambda: index_repository.delay(str(repository.pk)), robust=True)


@transaction.atomic
def set_model_access(
    *, user, organization_id: UUID, repository_id: UUID, allows_external_models: bool
) -> Repository:
    actor = require_role(user, organization_id, Role.ADMIN)
    repository = get_repository(user, organization_id, repository_id)
    if repository.allows_external_models != allows_external_models:
        repository.allows_external_models = allows_external_models
        repository.save(update_fields=["allows_external_models", "updated_at"])
        state = "allowed" if allows_external_models else "blocked"
        _audit(f"repository.models_{state}", actor, repository)
    return repository


@transaction.atomic
def disconnect(*, user, organization_id: UUID, repository_id: UUID) -> None:
    actor = require_role(user, organization_id, Role.ADMIN)
    repository = get_repository(user, organization_id, repository_id)
    _audit("repository.disconnected", actor, repository)
    repository.delete()


def _audit(action: str, actor, repository: Repository) -> None:
    audit.record(
        action,
        actor_id=actor.user_id,
        organization_id=actor.organization_id,
        target=repository,
        metadata={"name": repository.full_name},
    )
