from uuid import UUID

from django.db import IntegrityError, transaction
from rest_framework.exceptions import NotFound, ValidationError

from apps.agent_settings.models import (
    OPTIONAL_AGENTS,
    AgentKey,
    AgentSetting,
    McpServer,
    ModelSettings,
)
from apps.audit_logs import services as audit
from apps.organizations.models import Role
from apps.organizations.services import get_membership, require_role


def get_model_settings(user, organization_id: UUID) -> ModelSettings:
    membership = get_membership(user, organization_id)
    saved = ModelSettings.objects.filter(organization_id=organization_id).first()
    return saved or ModelSettings(organization=membership.organization)


def list_agents(user, organization_id: UUID) -> list[AgentSetting]:
    organization = get_membership(user, organization_id).organization
    saved = {item.key: item for item in organization.agent_settings.all()}
    return [
        saved.get(key) or AgentSetting(organization=organization, key=key)
        for key in AgentKey.values
    ]


def get_agent(user, organization_id: UUID, key: str) -> AgentSetting:
    for agent in list_agents(user, organization_id):
        if agent.key == key:
            return agent
    raise NotFound


@transaction.atomic
def save_model_settings(user, organization_id: UUID, serializer) -> None:
    actor = require_role(user, organization_id, Role.ADMIN)
    _record("settings.models_changed", actor, serializer.save(), "")


@transaction.atomic
def save_agent(user, organization_id: UUID, serializer) -> None:
    actor = require_role(user, organization_id, Role.ADMIN)
    key = serializer.instance.key
    if serializer.validated_data.get("is_enabled") is False and key not in OPTIONAL_AGENTS:
        raise ValidationError({"is_enabled": ["This agent is needed for every task."]})
    _record("settings.agent_changed", actor, serializer.save(), key)


@transaction.atomic
def add_mcp_server(user, organization_id: UUID, *, name: str, endpoint: str) -> McpServer:
    """New servers always start switched off."""
    actor = require_role(user, organization_id, Role.ADMIN)
    try:
        with transaction.atomic():
            server = McpServer.objects.create(
                organization_id=organization_id, name=name, endpoint=endpoint
            )
    except IntegrityError as error:
        raise ValidationError({"name": ["A server with this name already exists."]}) from error
    _record("mcp_server.added", actor, server, name)
    return server


def _get_mcp_server(organization_id: UUID, server_id: UUID) -> McpServer:
    server = McpServer.objects.filter(organization_id=organization_id, pk=server_id).first()
    if server is None:
        raise NotFound
    return server


@transaction.atomic
def set_mcp_server_enabled(
    user, organization_id: UUID, server_id: UUID, *, is_enabled: bool
) -> McpServer:
    actor = require_role(user, organization_id, Role.ADMIN)
    server = _get_mcp_server(organization_id, server_id)
    server.is_enabled = is_enabled
    server.save(update_fields=["is_enabled", "updated_at"])
    _record(f"mcp_server.{'enabled' if is_enabled else 'disabled'}", actor, server, server.name)
    return server


@transaction.atomic
def remove_mcp_server(user, organization_id: UUID, server_id: UUID) -> None:
    actor = require_role(user, organization_id, Role.ADMIN)
    server = _get_mcp_server(organization_id, server_id)
    _record("mcp_server.removed", actor, server, server.name)
    server.delete()


def _record(action: str, actor, target, name: str) -> None:
    audit.record(
        action,
        actor_id=actor.user_id,
        organization_id=actor.organization_id,
        target=target,
        metadata={"name": name},
    )
