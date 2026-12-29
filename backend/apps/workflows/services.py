from uuid import UUID

from django.db import transaction
from django.db.models import Max
from django.utils import timezone
from rest_framework.exceptions import NotFound, ValidationError

from apps.audit_logs import services as audit
from apps.notifications import services as notifications
from apps.organizations.models import Organization, Role
from apps.organizations.services import get_membership, require_role
from apps.repositories import github
from apps.repositories.models import Repository
from apps.workflows.models import ACTIVE_STATUSES, Workflow, WorkflowStatus
from apps.workflows.tasks import run_workflow
from core.exceptions import Conflict


def get_workflow(user, organization_id: UUID, workflow_id: UUID) -> Workflow:
    get_membership(user, organization_id)
    workflow = (
        Workflow.objects.select_related("repository", "created_by")
        .filter(organization_id=organization_id, pk=workflow_id)
        .first()
    )
    if workflow is None:
        raise NotFound
    return workflow


def create(
    *,
    user,
    organization_id: UUID,
    repository_id: UUID,
    title: str,
    description: str,
    target_branch: str,
) -> Workflow:
    """Saves the task in the queue, where the agents pick it up."""
    actor = require_role(user, organization_id, Role.MEMBER)
    repositories = Repository.objects.filter(organization_id=organization_id, pk=repository_id)
    repository = repositories.first()
    if repository is None:
        raise ValidationError({"repository_id": ["Choose a connected repository."]})
    if target_branch != repository.default_branch and (
        target_branch not in github.list_branches(repository.full_name)
    ):
        raise ValidationError({"target_branch": ["This branch does not exist."]})

    with transaction.atomic():
        # Locking the organization keeps task numbers unique and in order.
        Organization.objects.select_for_update().get(pk=organization_id)
        repository = repositories.select_for_update().first()
        if repository is None or not repository.allows_external_models:
            raise Conflict("An admin has to allow AI models to read this repository first.")
        numbers = Workflow.objects.filter(organization_id=organization_id)
        workflow = Workflow.objects.create(
            organization_id=organization_id,
            repository=repository,
            created_by=user,
            number=(numbers.aggregate(last=Max("number"))["last"] or 0) + 1,
            title=title,
            description=description,
            target_branch=target_branch,
        )
        _announce("created", "New task", actor, workflow)
        _queue(workflow)
    return workflow


def _queue(workflow: Workflow) -> None:
    # Robust: the task stays in the queue when the broker is down, and can be started later.
    transaction.on_commit(lambda: run_workflow.delay(str(workflow.pk)), robust=True)


@transaction.atomic
def start(*, user, organization_id: UUID, workflow_id: UUID) -> Workflow:
    """Starts a task that still waits, or tries a failed one again."""
    require_role(user, organization_id, Role.MEMBER)
    Workflow.objects.select_for_update().filter(
        organization_id=organization_id, pk=workflow_id
    ).first()
    workflow = get_workflow(user, organization_id, workflow_id)
    if workflow.status not in {WorkflowStatus.QUEUED, WorkflowStatus.FAILED}:
        raise Conflict("Only a waiting or failed task can be started.")
    if not workflow.repository.allows_external_models:
        raise Conflict("An admin has to allow AI models to read this repository first.")
    workflow.status = WorkflowStatus.QUEUED
    workflow.finished_at = None
    workflow.stages, workflow.events, workflow.changes = [], [], []
    workflow.save()
    _queue(workflow)
    return workflow


@transaction.atomic
def cancel(*, user, organization_id: UUID, workflow_id: UUID) -> Workflow:
    actor = require_role(user, organization_id, Role.MEMBER)
    # Locked first, so the status cannot change between the check and the update.
    Workflow.objects.select_for_update().filter(
        organization_id=organization_id, pk=workflow_id
    ).first()
    workflow = get_workflow(user, organization_id, workflow_id)
    if workflow.status not in ACTIVE_STATUSES:
        raise Conflict("This task has already ended.")
    workflow.status = WorkflowStatus.CANCELLED
    workflow.finished_at = timezone.now()
    for stage in workflow.stages:
        if stage["status"] == "running":
            stage["status"] = "cancelled"
    workflow.save(update_fields=["status", "finished_at", "stages", "updated_at"])
    _announce("cancelled", "Task cancelled", actor, workflow)
    return workflow


def _announce(verb: str, title: str, actor, workflow: Workflow) -> None:
    audit.record(
        f"workflow.{verb}",
        actor_id=actor.user_id,
        organization_id=actor.organization_id,
        target=workflow,
        metadata={"name": workflow.title},
    )
    notifications.notify_team(
        actor,
        title=title,
        text=f"{actor.user.name} {verb} “{workflow.title}”.",
        link=f"/app/workflows/{workflow.pk}",
    )
