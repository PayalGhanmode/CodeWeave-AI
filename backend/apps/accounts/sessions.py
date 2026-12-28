"""Refresh token rotation with reuse detection."""

import logging
from dataclasses import dataclass
from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import RefreshSession, User
from apps.audit_logs import services as audit

logger = logging.getLogger(__name__)


class InvalidSession(Exception):
    pass


@dataclass(frozen=True)
class IssuedTokens:
    access: str
    # None means the browser already holds the newest refresh token.
    refresh: str | None


def _new_token(user: User, session: RefreshSession) -> RefreshToken:
    token = RefreshToken.for_user(user)
    token["sid"] = str(session.pk)
    return token


def start_session(user: User) -> IssuedTokens:
    now = timezone.now()
    session = RefreshSession(
        user=user,
        rotated_at=now,
        expires_at=now + settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"],
    )
    token = _new_token(user, session)
    session.current_jti = token["jti"]
    session.save()
    return IssuedTokens(access=str(token.access_token), refresh=str(token))


def rotate_session(raw_token: str) -> IssuedTokens:
    try:
        presented = RefreshToken(raw_token)
        session_id, jti = presented["sid"], presented["jti"]
    except (TokenError, KeyError) as exc:
        raise InvalidSession from exc

    # The revocation on reuse must be saved, so the error is raised after the transaction.
    with transaction.atomic():
        tokens = _rotate_locked(session_id, jti)
    if tokens is None:
        raise InvalidSession
    return tokens


def _rotate_locked(session_id: str, jti: str) -> IssuedTokens | None:
    session = (
        RefreshSession.objects.select_for_update(of=("self",))
        .select_related("user")
        .filter(pk=session_id)
        .first()
    )
    now = timezone.now()
    if (
        session is None
        or session.revoked_at
        or session.expires_at <= now
        or not session.user.is_active
    ):
        return None

    token = _new_token(session.user, session)
    if jti == session.current_jti:
        session.previous_jti = jti
        session.current_jti = token["jti"]
        session.rotated_at = now
        session.expires_at = now + settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"]
        session.save()
        return IssuedTokens(access=str(token.access_token), refresh=str(token))

    grace = timedelta(seconds=settings.REFRESH_REUSE_GRACE_SECONDS)
    if jti == session.previous_jti and now - session.rotated_at <= grace:
        return IssuedTokens(access=str(token.access_token), refresh=None)

    session.revoked_at = now
    session.save(update_fields=["revoked_at", "updated_at"])
    audit.record("auth.refresh_reuse_detected", actor_id=session.user_id, target=session)
    logger.warning("Refresh token reuse detected; session %s revoked", session.pk)
    return None


def end_session(raw_token: str) -> None:
    try:
        session_id = RefreshToken(raw_token)["sid"]
    except (TokenError, KeyError):
        return
    RefreshSession.objects.filter(pk=session_id, revoked_at=None).update(revoked_at=timezone.now())


def end_all_sessions(user: User) -> None:
    user.refresh_sessions.filter(revoked_at=None).update(revoked_at=timezone.now())
