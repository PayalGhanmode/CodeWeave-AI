from django.contrib.postgres.fields import ArrayField
from django.contrib.postgres.indexes import GinIndex
from django.db import models

from apps.organizations.models import Organization
from core.models import BaseModel


class IndexStatus(models.TextChoices):
    NONE = "none"
    QUEUED = "queued"
    RUNNING = "running"
    READY = "ready"
    FAILED = "failed"


class Repository(BaseModel):
    organization = models.ForeignKey(
        Organization, on_delete=models.CASCADE, related_name="repositories"
    )
    github_id = models.BigIntegerField()
    full_name = models.CharField(max_length=200)
    description = models.CharField(max_length=500, blank=True)
    avatar_url = models.URLField(max_length=300)
    html_url = models.URLField(max_length=300)
    language = models.CharField(max_length=60, blank=True)
    default_branch = models.CharField(max_length=255)
    stars = models.PositiveIntegerField()
    open_issues = models.PositiveIntegerField()
    pushed_at = models.DateTimeField(null=True)
    synced_at = models.DateTimeField()
    allows_external_models = models.BooleanField(default=False)
    index_status = models.CharField(max_length=10, choices=IndexStatus, default=IndexStatus.NONE)
    index_error = models.CharField(max_length=300, blank=True)
    index_requested_at = models.DateTimeField(null=True)
    indexed_at = models.DateTimeField(null=True)
    indexed_sha = models.CharField(max_length=64, blank=True)
    index_stats = models.JSONField(default=dict)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["organization", "github_id"], name="repository_organization_github_unique"
            )
        ]

    def __str__(self) -> str:
        return self.full_name


class RepositoryFile(BaseModel):
    """A file of the default branch whose code can be searched."""

    repository = models.ForeignKey(Repository, on_delete=models.CASCADE, related_name="files")
    path = models.CharField(max_length=1000)
    language = models.CharField(max_length=20)
    content_hash = models.CharField(max_length=64)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["repository", "path"], name="repository_file_path_unique"
            )
        ]

    def __str__(self) -> str:
        return self.path


class RepositoryChunk(models.Model):
    """A function, class or section, with likely secrets already replaced."""

    repository = models.ForeignKey(Repository, on_delete=models.CASCADE, related_name="chunks")
    file = models.ForeignKey(RepositoryFile, on_delete=models.CASCADE, related_name="chunks")
    start_line = models.PositiveIntegerField()
    end_line = models.PositiveIntegerField()
    symbol = models.CharField(max_length=200, blank=True)
    content = models.TextField()
    terms = ArrayField(models.TextField())

    class Meta:
        indexes = [GinIndex(fields=["terms"], name="repository_chunk_terms")]

    def __str__(self) -> str:
        return f"{self.file_id}:{self.start_line}-{self.end_line}"
