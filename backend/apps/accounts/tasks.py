from celery import shared_task
from django.conf import settings
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode

from apps.accounts.models import User


@shared_task(autoretry_for=(OSError,), retry_backoff=True, max_retries=3)
def send_password_reset(user_id: str | None) -> None:
    """The link is created here so that it never passes through the message broker."""
    user = User.objects.filter(pk=user_id, is_active=True).first() if user_id else None
    if user is None:
        return
    uid = urlsafe_base64_encode(force_bytes(user.pk))
    token = default_token_generator.make_token(user)
    # A fragment is not sent to servers, which keeps the token out of access logs.
    link = f"{settings.FRONTEND_URL}/reset-password#uid={uid}&token={token}"
    send_mail(
        subject="Reset your CodeWeave AI password",
        message=(
            f"Hi {user.name},\n\n"
            f"Use this link to choose a new password. It works once and expires in one hour:\n\n"
            f"{link}\n\n"
            "If you did not ask for this, you can ignore this email.\n"
        ),
        from_email=None,
        recipient_list=[user.email],
    )
