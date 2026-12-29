import time
from uuid import UUID, uuid4

from django.db import transaction
from django.db.models import Max
from django.utils import timezone
from kombu.exceptions import OperationalError
from rest_framework.exceptions import NotFound, ValidationError

from apps.audit_logs import services as audit
from apps.notifications import services as notifications
from apps.notifications.models import Notification
from apps.organizations.models import Organization, Role
from apps.organizations.services import get_membership, require_role
from apps.repositories import github, publishing
from apps.repositories.models import Repository
from apps.workflows import delivery
from apps.workflows.models import ACTIVE_STATUSES, Workflow, WorkflowStatus
from apps.workflows.progress import Progress
from apps.workflows.tasks import publish_workflow, run_workflow
from core.exceptions import Conflict

MAX_COMMENTS = 200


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


def _lock(user, organization_id: UUID, workflow_id: UUID) -> Workflow:
    """Locked first, so the status cannot change between a check and the update."""
    Workflow.objects.select_for_update().filter(
        organization_id=organization_id, pk=workflow_id
    ).first()
    return get_workflow(user, organization_id, workflow_id)


def _reset(workflow: Workflow) -> None:
    workflow.status = WorkflowStatus.QUEUED
    workflow.finished_at = None
    workflow.stages, workflow.events = [], []
    workflow.save()


@transaction.atomic
def start(*, user, organization_id: UUID, workflow_id: UUID) -> Workflow:
    """Starts a task that still waits, or tries a failed one again."""
    require_role(user, organization_id, Role.MEMBER)
    workflow = _lock(user, organization_id, workflow_id)
    again = {WorkflowStatus.FAILED, WorkflowStatus.DRAFTED}
    if workflow.status not in {WorkflowStatus.QUEUED, *again}:
        raise Conflict("Only a waiting or failed task can be started.")
    if not workflow.repository.allows_external_models:
        raise Conflict("An admin has to allow AI models to read this repository first.")
    if workflow.status in again:
        workflow.changes, workflow.results = [], {}
    _reset(workflow)
    _queue(workflow)
    return workflow


@transaction.atomic
def cancel(*, user, organization_id: UUID, workflow_id: UUID) -> Workflow:
    actor = require_role(user, organization_id, Role.MEMBER)
    workflow = _lock(user, organization_id, workflow_id)
    if workflow.status not in ACTIVE_STATUSES:
        raise Conflict("This task has already ended.")
    if workflow.approved_hash:
        raise Conflict("This change is being sent to GitHub, so it is too late to cancel.")
    workflow.status = WorkflowStatus.CANCELLED
    workflow.finished_at = timezone.now()
    for stage in workflow.stages:
        if stage["status"] == "running":
            stage["status"] = "cancelled"
    workflow.save(update_fields=["status", "finished_at", "stages", "updated_at"])
    _announce("cancelled", "Task cancelled", actor, workflow)
    return workflow


@transaction.atomic
def decide(
    *,
    user,
    organization_id: UUID,
    workflow_id: UUID,
    decision: str,
    comment: str,
    change_hash: str,
) -> Workflow:
    actor = require_role(user, organization_id, Role.MEMBER)
    workflow = _lock(user, organization_id, workflow_id)
    if workflow.status != WorkflowStatus.AWAITING_APPROVAL:
        raise Conflict("This task is not waiting for a decision.")
    if change_hash != workflow.change_hash:
        raise Conflict("The change is different now. Reload the page and read it again.")
    if decision != "approve" and not comment:
        raise ValidationError({"comment": ["Say why, in a few words."]})

    if decision == "approve":
        _check_approval(user, workflow, comment)
        workflow.status = WorkflowStatus.RUNNING
        workflow.approved_hash = change_hash
        workflow.save()
        Progress(workflow, resume=True).decide("completed", _with_reason("Approved", comment))
        transaction.on_commit(lambda: _publish(workflow))
        _announce("approved", "Change approved", actor, workflow)
    elif decision == "reject":
        # Progress only writes to running tasks.
        workflow.status = WorkflowStatus.RUNNING
        workflow.save()
        Progress(workflow, resume=True).decide("failed", _with_reason("Rejected", comment))
        workflow.status = WorkflowStatus.REJECTED
        workflow.finished_at = timezone.now()
        workflow.save(update_fields=["status", "finished_at", "updated_at"])
        _announce("rejected", "Change rejected", actor, workflow)
    else:
        workflow.feedback = [*workflow.feedback, comment][-10:]
        _reset(workflow)
        _queue(workflow)
        _announce("changes_requested", "Changes requested", actor, workflow, "sent back")
    workflow.refresh_from_db()
    return workflow


@transaction.atomic
def delete(*, user, organization_id: UUID, workflow_id: UUID) -> None:
    """Members delete their own tasks, and admins every task. GitHub is left as it is."""
    actor = require_role(user, organization_id, Role.MEMBER)
    workflow = _lock(user, organization_id, workflow_id)
    if workflow.created_by_id != user.pk:
        require_role(user, organization_id, Role.ADMIN)
    if workflow.status == WorkflowStatus.RUNNING:
        raise Conflict("Agents are working on this task. Cancel it first.")
    # These would lead to a page that no longer exists.
    links = [f"/app/{page}/{workflow.pk}" for page in ("workflows", "approvals")]
    Notification.objects.filter(organization_id=organization_id, link__in=links).delete()
    audit.record(
        "workflow.deleted",
        actor_id=actor.user_id,
        organization_id=organization_id,
        target=workflow,
        metadata={"name": workflow.title},
    )
    workflow.delete()


def _publish(workflow: Workflow) -> None:
    try:
        publish_workflow.delay(str(workflow.pk))
    except OperationalError:
        delivery.hand_back(workflow, "The queue is not running. Try again in a moment.")


def _check_approval(user, workflow: Workflow, comment: str) -> None:
    if not publishing.is_available():
        raise Conflict(
            "This server cannot open pull requests yet. Add GITHUB_PUBLISH_TOKEN to .env and "
            "restart it."
        )
    findings = workflow.results["findings"]
    serious = [item for item in findings if item["source"] == "security"]
    if any(item["severity"] == "critical" for item in serious):
        require_role(user, workflow.organization_id, Role.ADMIN)
    is_risky = (
        workflow.results["testProblem"]
        or any(item["severity"] == "critical" for item in findings)
        or any(item["severity"] != "minor" for item in serious)
        or any(test["status"] == "failed" for test in workflow.results["tests"])
    )
    if is_risky and not comment:
        raise ValidationError({"comment": ["Say why this is safe despite the high risk."]})


def _with_reason(text: str, comment: str) -> str:
    return f"{text}: {comment}" if comment else text


@transaction.atomic
def add_comment(*, user, organization_id: UUID, workflow_id: UUID, path: str, body: str) -> None:
    require_role(user, organization_id, Role.MEMBER)
    workflow = _lock(user, organization_id, workflow_id)
    if path not in {item["path"] for item in workflow.changes}:
        raise ValidationError({"path": ["Choose a changed file."]})
    if len(workflow.comments) >= MAX_COMMENTS:
        raise Conflict("This task has too many comments.")
    entry = {"id": str(uuid4()), "path": path, "author": user.name, "body": body}
    workflow.comments = [*workflow.comments, {**entry, "at": int(time.time() * 1000)}]
    workflow.save(update_fields=["comments", "updated_at"])


def _announce(verb: str, title: str, actor, workflow: Workflow, phrase: str = "") -> None:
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
        text=f"{actor.user.name} {phrase or verb} “{workflow.title}”.",
        link=f"/app/workflows/{workflow.pk}",
    )
