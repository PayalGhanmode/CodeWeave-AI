from functools import partial

from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from django.utils.encoding import force_str
from django.utils.http import urlsafe_base64_decode
from rest_framework.exceptions import ValidationError

from apps.accounts import sessions
from apps.accounts.models import User
from apps.accounts.tasks import send_password_reset
from apps.audit_logs import services as audit
from apps.organizations.services import create_organization


def register_user(*, email: str, name: str, password: str) -> User:
    try:
        with transaction.atomic():
            user = User.objects.create_user(email=email, name=name, password=password)
            create_organization(owner=user, name=f"{name}'s workspace")
            audit.record("auth.registered", actor_id=user.pk, target=user)
    except IntegrityError as exc:
        # Two simultaneous registrations can both pass the serializer check.
        if User.objects.filter(email=email).exists():
            raise ValidationError({"email": ["An account with this email exists."]}) from exc
        raise
    return user


def request_password_reset(email: str) -> None:
    """Always behaves the same for the caller, so it does not reveal who has an account."""
    user = User.objects.filter(email=email, is_active=True).first()
    transaction.on_commit(partial(send_password_reset.delay, str(user.pk) if user else None))


def user_from_reset_link(uid: str, token: str) -> User:
    try:
        user = User.objects.select_for_update().get(
            pk=force_str(urlsafe_base64_decode(uid)), is_active=True
        )
    except (User.DoesNotExist, ValueError, DjangoValidationError):
        user = None
    if user is None or not default_token_generator.check_token(user, token):
        raise ValidationError({"token": ["This reset link is invalid or has expired."]})
    return user


def set_new_password(user: User, password: str) -> None:
    user.set_password(password)
    user.save(update_fields=["password"])
    sessions.end_all_sessions(user)
    audit.record("auth.password_reset", actor_id=user.pk, target=user)
