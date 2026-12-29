import hashlib
import json

from django.conf import settings
from django.db import models

from apps.organizations.models import Organization
from apps.repositories.models import Repository
from core.models import BaseModel


class WorkflowStatus(models.TextChoices):
    QUEUED = "queued"
    RUNNING = "running"
    AWAITING_APPROVAL = "awaiting_approval"
    # A change from before the agents could test. New tasks never get this status.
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
    results = models.JSONField(default=dict)
    comments = models.JSONField(default=list)
    # What people asked for when they sent the change back.
    feedback = models.JSONField(default=list)
    # The commit the change was made for. Empty when the repository had no files.
    base_sha = models.CharField(max_length=64, blank=True)
    # Set while an approved change is being published.
    approved_hash = models.CharField(max_length=64, blank=True)
    pull_request_url = models.URLField(max_length=300, blank=True)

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

    @property
    def change_hash(self) -> str:
        """Stands for this exact change. An approval is only valid for one of these."""
        files = sorted((item["path"], item["after"]) for item in self.changes)
        return hashlib.sha256(json.dumps([self.base_sha, files]).encode()).hexdigest()

    @property
    def publish_branch(self) -> str:
        """Another change gets another branch, so an old one can never be published by mistake."""
        return f"codeweave/task-{self.number}-{self.change_hash[:8]}"
