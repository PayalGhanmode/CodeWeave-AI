from uuid import UUID

from django.db import transaction
from kombu.exceptions import OperationalError
from rest_framework.exceptions import APIException, NotFound, ValidationError

from ai_engine.rag.redaction import redact
from apps.audit_logs import services as audit
from apps.notifications import services as notifications
from apps.organizations.models import Role
from apps.organizations.services import get_membership, require_role
from apps.plans import documents
from apps.plans.models import Plan, PlanStatus, PlanTask, PlanTaskStatus
from apps.repositories import publishing
from apps.repositories.models import Repository
from apps.workflows import services as workflows
from apps.workflows.models import ACTIVE_STATUSES, WorkflowStatus
from core.exceptions import Conflict

MIN_TEXT_LENGTH = 40
OPEN_STATUSES = [PlanTaskStatus.WAITING, PlanTaskStatus.STARTED]


def get_plan(user, organization_id: UUID, plan_id: UUID) -> Plan:
    get_membership(user, organization_id)
    plan = (
        Plan.objects.select_related("repository", "created_by")
        .prefetch_related("tasks__workflow")
        .filter(organization_id=organization_id, pk=plan_id)
        .first()
    )
    if plan is None:
        raise NotFound
    return plan


def _lock(user, organization_id: UUID, plan_id: UUID) -> Plan:
    """For changes. Members change their own plans, and admins every plan."""
    require_role(user, organization_id, Role.MEMBER)
    Plan.objects.select_for_update().filter(organization_id=organization_id, pk=plan_id).first()
    plan = get_plan(user, organization_id, plan_id)
    if plan.created_by_id != user.pk:
        require_role(user, organization_id, Role.ADMIN)
    return plan


def create(
    *, user, organization_id: UUID, repository_id: UUID, name: str, description: str, files: list
) -> Plan:
    require_role(user, organization_id, Role.MEMBER)
    repository = Repository.objects.filter(
        organization_id=organization_id, pk=repository_id
    ).first()
    if repository is None:
        raise ValidationError({"repository_id": ["Choose a connected repository."]})
    if not repository.allows_external_models:
        raise Conflict("An admin has to allow AI models to read this repository first.")
    texts = documents.read(files)
    if len(description) + sum(len(item["text"]) for item in texts) < MIN_TEXT_LENGTH:
        raise ValidationError(
            {"description": ["Describe the project in a few sentences, or add a document."]}
        )
    with transaction.atomic():
        plan = Plan.objects.create(
            organization_id=organization_id,
            repository=repository,
            created_by=user,
            name=name,
            description=redact(description),
            documents=texts,
        )
        _record("created", user, plan)
        _queue_writing(plan)
    return plan


@transaction.atomic
def write_again(*, user, organization_id: UUID, plan_id: UUID) -> None:
    plan = _lock(user, organization_id, plan_id)
    if plan.status not in {PlanStatus.FAILED, PlanStatus.READY}:
        raise Conflict("This plan cannot be written again now.")
    Plan.objects.filter(pk=plan.pk).update(status=PlanStatus.WRITING, error="")
    _queue_writing(plan)


def _queue_writing(plan: Plan) -> None:
    from apps.plans.tasks import write_plan

    def send():
        try:
            write_plan.delay(str(plan.pk))
        except OperationalError:
            fail_writing(plan, "The queue is not running. Try again in a moment.")

    transaction.on_commit(send)


def fail_writing(plan: Plan, message: str) -> None:
    Plan.objects.filter(pk=plan.pk, status=PlanStatus.WRITING).update(
        status=PlanStatus.FAILED, error=message[:400]
    )


@transaction.atomic
def save_tasks(*, user, organization_id: UUID, plan_id: UUID, tasks: list[dict]) -> None:
    """Replaces the whole list, in the given order."""
    plan = _lock(user, organization_id, plan_id)
    if plan.status != PlanStatus.READY:
        raise Conflict("The tasks can only be changed before the plan starts.")
    replace_tasks(plan, tasks)


def replace_tasks(plan: Plan, tasks: list[dict]) -> None:
    PlanTask.objects.filter(plan=plan).delete()
    PlanTask.objects.bulk_create(
        PlanTask(plan=plan, position=position, **values) for position, values in enumerate(tasks, 1)
    )


@transaction.atomic
def start(*, user, organization_id: UUID, plan_id: UUID) -> None:
    plan = _lock(user, organization_id, plan_id)
    if plan.status != PlanStatus.READY:
        raise Conflict("This plan is not ready to start.")
    if not plan.tasks.exists():
        raise Conflict("Add at least one task first.")
    if not publishing.is_available():
        raise Conflict(
            "Each task builds on the pull request before it, and this server cannot open pull "
            "requests yet. Add GITHUB_PUBLISH_TOKEN to .env and restart it."
        )
    # Locked, so that two plans cannot start at the same moment.
    Repository.objects.select_for_update().get(pk=plan.repository_id)
    if Plan.objects.filter(repository=plan.repository, status=PlanStatus.ACTIVE).exists():
        raise Conflict("Another plan is already running for this repository.")
    plan.status = PlanStatus.ACTIVE
    plan.save(update_fields=["status", "updated_at"])
    _record("started", user, plan)
    _start_next(plan, must_start=True)


@transaction.atomic
def retry_task(*, user, organization_id: UUID, plan_id: UUID) -> None:
    """Makes a new task from the step that got stuck."""
    plan = _lock(user, organization_id, plan_id)
    task = _stuck_task(plan)
    PlanTask.objects.filter(pk=task.pk).update(
        status=PlanTaskStatus.WAITING, workflow=None, is_closed=False
    )
    _start_next(plan, must_start=True)


@transaction.atomic
def skip_task(*, user, organization_id: UUID, plan_id: UUID) -> None:
    plan = _lock(user, organization_id, plan_id)
    task = _stuck_task(plan)
    PlanTask.objects.filter(pk=task.pk).update(status=PlanTaskStatus.SKIPPED)
    _start_next(plan)


def _stuck_task(plan: Plan) -> PlanTask:
    task = _current_task(plan)
    if plan.status != PlanStatus.ACTIVE or task is None or not is_stuck(task):
        raise Conflict("No step of this plan is stuck.")
    return task


def is_stuck(task: PlanTask) -> bool:
    """The step has ended without its code being merged, so the plan cannot go on by itself."""
    if task.status != PlanTaskStatus.STARTED:
        return False
    if task.workflow is None or task.is_closed:
        return True
    return task.workflow.status not in {*ACTIVE_STATUSES, WorkflowStatus.COMPLETED}


@transaction.atomic
def delete(*, user, organization_id: UUID, plan_id: UUID) -> None:
    """Also stops the plan. Tasks it has already created stay."""
    plan = _lock(user, organization_id, plan_id)
    _record("deleted", user, plan)
    plan.delete()


def advance(plan_id: UUID) -> None:
    """Goes on with the next step once the pull request of the current one is merged."""
    plan = (
        Plan.objects.select_related("repository", "created_by")
        .filter(pk=plan_id, status=PlanStatus.ACTIVE)
        .first()
    )
    task = _current_task(plan) if plan else None
    if task is None:
        return
    if task.status == PlanTaskStatus.STARTED:
        workflow = task.workflow
        if workflow is None or not workflow.pull_request_url:
            return
        try:
            state = publishing.pull_request_state(
                plan.repository.full_name, workflow.pull_request_url
            )
        except publishing.PublishFailed as error:
            _set_error(plan, str(error))
            return
        rows = PlanTask.objects.filter(pk=task.pk, status=PlanTaskStatus.STARTED, workflow=workflow)
        if state != "merged":
            _set_error(plan, "")
            is_closed = state == "closed"
            if rows.exclude(is_closed=is_closed).update(is_closed=is_closed) and is_closed:
                _tell(plan, "Plan is waiting", f"“{task.title}” was closed without merging.")
            return
        rows.update(status=PlanTaskStatus.DONE, is_closed=False)
    with transaction.atomic():
        locked = (
            Plan.objects.select_for_update(of=("self",))
            .select_related("repository", "created_by")
            .filter(pk=plan_id, status=PlanStatus.ACTIVE)
            .first()
        )
        if locked:
            _start_next(locked)


def _current_task(plan: Plan) -> PlanTask | None:
    return (
        PlanTask.objects.select_related("workflow")
        .filter(plan=plan, status__in=OPEN_STATUSES)
        .first()
    )


def _start_next(plan: Plan, *, must_start: bool = False) -> None:
    """The plan has to be locked. With `must_start` a problem is raised instead of saved."""
    task = _current_task(plan)
    if task is None:
        Plan.objects.filter(pk=plan.pk).update(status=PlanStatus.COMPLETED, error="")
        _tell(plan, "Plan completed", "every task is done.")
        return
    if task.status == PlanTaskStatus.STARTED:
        return
    try:
        workflow = workflows.create(
            user=plan.created_by,
            organization_id=plan.organization_id,
            repository_id=plan.repository_id,
            title=task.title,
            description=task.description,
            target_branch=plan.repository.default_branch,
        )
    except APIException as error:
        if must_start:
            raise
        _set_error(plan, f"The next task could not start: {error.detail}")
        return
    PlanTask.objects.filter(pk=task.pk).update(status=PlanTaskStatus.STARTED, workflow=workflow)
    _set_error(plan, "")


def _set_error(plan: Plan, message: str) -> None:
    Plan.objects.filter(pk=plan.pk).exclude(error=message[:400]).update(error=message[:400])


def _tell(plan: Plan, title: str, text: str) -> None:
    notifications.notify(
        [plan.created_by_id],
        plan.organization_id,
        title=title,
        text=f"“{plan.name}”: {text}",
        link=f"/app/plans/{plan.pk}",
    )


def _record(verb: str, user, plan: Plan) -> None:
    audit.record(
        f"plan.{verb}",
        actor_id=user.pk,
        organization_id=plan.organization_id,
        target=plan,
        metadata={"name": plan.name},
    )
