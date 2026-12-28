from django.db import models

from apps.organizations.models import Organization
from core.models import BaseModel


class ChatModel(models.TextChoices):
    GEMINI_FLASH = "gemini-3.8-flash", "Gemini 3.8 Flash"
    GEMINI_FLASH_LITE = "gemini-3.5-flash-lite", "Gemini 3.5 Flash-Lite"


class AgentKey(models.TextChoices):
    REQUIREMENTS = "requirements"
    REPOSITORY = "repository"
    PLANNING = "planning"
    DEVELOPMENT = "development"
    TESTING = "testing"
    REVIEW = "review"
    SECURITY = "security"
    DOCUMENTATION = "documentation"


# Tests, review and security checks protect the approval step, so they cannot be switched off.
OPTIONAL_AGENTS = {AgentKey.DOCUMENTATION}


class ModelSettings(BaseModel):
    organization = models.OneToOneField(
        Organization, on_delete=models.CASCADE, related_name="model_settings"
    )
    primary_model = models.CharField(
        max_length=60, choices=ChatModel, default=ChatModel.GEMINI_FLASH
    )
    # Blank means: wait instead of switching to another model.
    fallback_model = models.CharField(
        max_length=60, choices=ChatModel, blank=True, default=ChatModel.GEMINI_FLASH_LITE
    )
    token_budget = models.PositiveIntegerField(default=500_000)

    def __str__(self) -> str:
        return self.primary_model


class AgentSetting(BaseModel):
    """Stored only for agents that differ from the defaults."""

    organization = models.ForeignKey(
        Organization, on_delete=models.CASCADE, related_name="agent_settings"
    )
    key = models.CharField(max_length=20, choices=AgentKey)
    is_enabled = models.BooleanField(default=True)
    # Blank means: use the organization's main model.
    model = models.CharField(max_length=60, choices=ChatModel, blank=True)
    max_steps = models.PositiveSmallIntegerField(default=15)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["organization", "key"], name="agent_setting_organization_key_unique"
            )
        ]

    def __str__(self) -> str:
        return self.key


class McpServer(BaseModel):
    organization = models.ForeignKey(
        Organization, on_delete=models.CASCADE, related_name="mcp_servers"
    )
    name = models.CharField(max_length=60)
    endpoint = models.URLField(max_length=300)
    is_enabled = models.BooleanField(default=False)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["organization", "name"], name="mcp_server_organization_name_unique"
            )
        ]

    def __str__(self) -> str:
        return self.name
