import secrets
from uuid import UUID

from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils.text import slugify
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError

from apps.audit_logs import services as audit
from apps.notifications import services as notifications
from apps.organizations.models import Organization, OrganizationMembership, Role
from core.exceptions import Conflict


@transaction.atomic
def create_organization(*, owner, name: str) -> OrganizationMembership:
    slug = f"{slugify(name)[:60] or 'workspace'}-{secrets.token_hex(4)}"
    organization = Organization.objects.create(name=name, slug=slug)
    membership = OrganizationMembership.objects.create(
        organization=organization, user=owner, role=Role.OWNER
    )
    audit.record(
        "organization.created",
        actor_id=owner.pk,
        organization_id=organization.pk,
        target=organization,
    )
    return membership


def get_membership(user, organization_id: UUID) -> OrganizationMembership:
    """Non-members get "not found", so they cannot learn that an organization exists."""
    membership = (
        OrganizationMembership.objects.select_related("organization")
        .filter(user=user, organization_id=organization_id)
        .first()
    )
    if membership is None:
        raise NotFound
    return membership


_RANKS = {Role.VIEWER: 0, Role.MEMBER: 1, Role.ADMIN: 2, Role.OWNER: 3}
_REFUSALS = {
    Role.MEMBER: "Viewers can look around but not change anything.",
    Role.ADMIN: "Only owners and admins can do this.",
}


def require_role(user, organization_id: UUID, minimum: Role) -> OrganizationMembership:
    membership = get_membership(user, organization_id)
    if _RANKS[membership.role] < _RANKS[minimum]:
        raise PermissionDenied(_REFUSALS[minimum])
    return membership


def _lock_for_member_change(user, organization_id: UUID) -> OrganizationMembership:
    """Locks the organization first, so roles and the owner count cannot change meanwhile."""
    Organization.objects.select_for_update().filter(pk=organization_id).first()
    return get_membership(user, organization_id)


def _get_target(actor: OrganizationMembership, membership_id: UUID) -> OrganizationMembership:
    target = (
        OrganizationMembership.objects.select_related("user")
        .filter(organization_id=actor.organization_id, pk=membership_id)
        .first()
    )
    if target is None:
        raise NotFound
    return target


def _require_manager(actor: OrganizationMembership, *roles: str) -> None:
    if not actor.can_manage_members:
        raise PermissionDenied("Only owners and admins can manage members.")
    if Role.OWNER in roles and actor.role != Role.OWNER:
        raise PermissionDenied("Only an owner can manage owners.")


def _require_another_owner(target: OrganizationMembership) -> None:
    owners = OrganizationMembership.objects.filter(
        organization_id=target.organization_id, role=Role.OWNER
    )
    if not owners.exclude(pk=target.pk).exists():
        raise Conflict("An organization needs at least one owner.")


@transaction.atomic
def add_member(*, user, organization_id: UUID, email: str, role: str) -> OrganizationMembership:
    actor = _lock_for_member_change(user, organization_id)
    _require_manager(actor, role)
    new_user = get_user_model().objects.filter(email=email, is_active=True).first()
    if new_user is None:
        raise ValidationError({"email": ["No account uses this email yet."]})
    membership, created = OrganizationMembership.objects.get_or_create(
        organization_id=organization_id, user=new_user, defaults={"role": role}
    )
    if not created:
        raise ValidationError({"email": ["This person is already a member."]})
    _audit_member("organization.member_added", actor, membership, role=role)
    notifications.notify(
        [new_user.pk],
        organization_id,
        title="You joined a team",
        text=f"{user.name} added you to {actor.organization.name} as {role}.",
        link="/app",
    )
    return membership


@transaction.atomic
def change_role(
    *, user, organization_id: UUID, membership_id: UUID, role: str
) -> OrganizationMembership:
    actor = _lock_for_member_change(user, organization_id)
    _require_manager(actor)
    target = _get_target(actor, membership_id)
    _require_manager(actor, role, target.role)
    if target.role == Role.OWNER and role != Role.OWNER:
        _require_another_owner(target)
    previous, target.role = target.role, role
    target.save(update_fields=["role", "updated_at"])
    _audit_member("organization.member_role_changed", actor, target, role=role, previous=previous)
    return target


@transaction.atomic
def remove_member(*, user, organization_id: UUID, membership_id: UUID) -> None:
    actor = _lock_for_member_change(user, organization_id)
    if actor.pk != membership_id:
        _require_manager(actor)
    target = _get_target(actor, membership_id)
    if actor.pk != target.pk:
        _require_manager(actor, target.role)
    if target.role == Role.OWNER:
        _require_another_owner(target)
    _audit_member("organization.member_removed", actor, target, role=target.role)
    target.delete()


def _audit_member(action: str, actor, target, **metadata) -> None:
    audit.record(
        action,
        actor_id=actor.user_id,
        organization_id=actor.organization_id,
        target=target,
        metadata={"user_id": str(target.user_id), **metadata},
    )
