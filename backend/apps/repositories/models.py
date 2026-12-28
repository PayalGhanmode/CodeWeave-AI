from django.db import models

from apps.organizations.models import Organization
from core.models import BaseModel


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

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["organization", "github_id"], name="repository_organization_github_unique"
            )
        ]

    def __str__(self) -> str:
        return self.full_name
