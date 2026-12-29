from django.conf import settings
from django.db import models

from apps.organizations.models import Organization
from apps.repositories.models import Repository
from apps.workflows.models import Workflow
from core.models import BaseModel


class PlanStatus(models.TextChoices):
    WRITING = "writing"
    READY = "ready"
    FAILED = "failed"
    ACTIVE = "active"
    COMPLETED = "completed"


class PlanTaskStatus(models.TextChoices):
    WAITING = "waiting"
    STARTED = "started"
    DONE = "done"
    SKIPPED = "skipped"


class Plan(BaseModel):
    """A project description, split into tasks that run one after the other."""

    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name="plans")
    repository = models.ForeignKey(Repository, on_delete=models.CASCADE, related_name="plans")
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="plans"
    )
    name = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    # The name and text of each file. Likely secrets are already removed.
    documents = models.JSONField(default=list)
    status = models.CharField(max_length=20, choices=PlanStatus, default=PlanStatus.WRITING)
    summary = models.TextField(blank=True)
    # What keeps the plan from going on, for people to read.
    error = models.CharField(max_length=400, blank=True)

    class Meta:
        indexes = [models.Index(fields=["organization", "created_at"])]

    def __str__(self) -> str:
        return self.name


class PlanTask(BaseModel):
    plan = models.ForeignKey(Plan, on_delete=models.CASCADE, related_name="tasks")
    position = models.PositiveSmallIntegerField()
    title = models.CharField(max_length=120)
    description = models.TextField()
    source = models.CharField(max_length=300, blank=True)
    status = models.CharField(max_length=20, choices=PlanTaskStatus, default=PlanTaskStatus.WAITING)
    workflow = models.ForeignKey(
        Workflow, on_delete=models.SET_NULL, null=True, related_name="plan_tasks"
    )
    is_closed = models.BooleanField(default=False)

    class Meta:
        ordering = ["position"]
        constraints = [
            models.UniqueConstraint(fields=["plan", "position"], name="plan_task_position_unique")
        ]

    def __str__(self) -> str:
        return self.title
