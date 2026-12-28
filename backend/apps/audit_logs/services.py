from typing import Any
from uuid import UUID

from django.db import models

from apps.audit_logs.models import AuditLog


def record(
    action: str,
    *,
    actor_id: UUID | None = None,
    organization_id: UUID | None = None,
    target: models.Model | None = None,
    metadata: dict[str, Any] | None = None,
) -> AuditLog:
    return AuditLog.objects.create(
        action=action,
        actor_id=actor_id,
        organization_id=organization_id,
        target_type=target._meta.label if target else "",
        target_id=str(target.pk) if target else "",
        metadata=metadata or {},
    )
