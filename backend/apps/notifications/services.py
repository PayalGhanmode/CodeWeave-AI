from collections.abc import Iterable
from uuid import UUID

from apps.notifications.models import Notification
from apps.organizations.models import OrganizationMembership


def notify(
    user_ids: Iterable[UUID], organization_id: UUID, *, title: str, text: str, link: str
) -> None:
    Notification.objects.bulk_create(
        Notification(
            user_id=user_id,
            organization_id=organization_id,
            title=title,
            text=text[:400],
            link=link,
        )
        for user_id in user_ids
    )


def notify_team(actor: OrganizationMembership, *, title: str, text: str, link: str) -> None:
    """Tells everyone in the organization except the person who did it."""
    others = OrganizationMembership.objects.filter(organization_id=actor.organization_id).exclude(
        user_id=actor.user_id
    )
    user_ids = others.values_list("user_id", flat=True)
    notify(user_ids, actor.organization_id, title=title, text=text, link=link)
