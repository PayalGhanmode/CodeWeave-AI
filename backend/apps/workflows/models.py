from django.conf import settings
from django.db import models

from apps.organizations.models import Organization
from apps.repositories.models import Repository
from core.models import BaseModel


class WorkflowStatus(models.TextChoices):
    QUEUED = "queued"
    RUNNING = "running"
    AWAITING_APPROVAL = "awaiting_approval"
    # A change was written, but nothing has tested it yet.
    DRAFTED = "drafted"
    COMPLETED = "completed"
    FAILED = "failed"
    REJECTED = "rejected"
    CANCELLED = "cancelled"


ACTIVE_STATUSES = {
    WorkflowStatus.QUEUED,
    WorkflowStatus.RUNNING,
    WorkflowStatus.AWAITING_APPROVAL,
}


class Workflow(BaseModel):
    organization = models.ForeignKey(
        Organization, on_delete=models.CASCADE, related_name="workflows"
    )
    repository = models.ForeignKey(Repository, on_delete=models.CASCADE, related_name="workflows")
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="workflows"
    )
    number = models.PositiveIntegerField()
    title = models.CharField(max_length=120)
    description = models.TextField()
    target_branch = models.CharField(max_length=255)
    status = models.CharField(max_length=20, choices=WorkflowStatus, default=WorkflowStatus.QUEUED)
    finished_at = models.DateTimeField(null=True)
    # Written by the engine, in the form the screens read. Empty until agents start.
    stages = models.JSONField(default=list)
    events = models.JSONField(default=list)
    changes = models.JSONField(default=list)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["organization", "number"], name="workflow_organization_number_unique"
            ),
            models.CheckConstraint(
                condition=models.Q(status__in=WorkflowStatus.values), name="workflow_status_valid"
            ),
        ]
        indexes = [models.Index(fields=["organization", "created_at"])]

    def __str__(self) -> str:
        return self.title
