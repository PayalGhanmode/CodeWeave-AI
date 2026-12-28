from django.conf import settings
from django.contrib.auth import authenticate
from django.db import transaction
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.exceptions import AuthenticationFailed, PermissionDenied
from rest_framework.generics import RetrieveUpdateAPIView
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts import serializers, services, sessions
from apps.audit_logs import services as audit


def set_refresh_cookie(response: Response, token: str) -> None:
    response.set_cookie(
        settings.REFRESH_COOKIE_NAME,
        token,
        max_age=int(settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"].total_seconds()),
        path=settings.REFRESH_COOKIE_PATH,
        secure=settings.SECURE_COOKIES,
        httponly=True,
        samesite="Lax",
    )


def clear_refresh_cookie(response: Response) -> None:
    response.delete_cookie(
        settings.REFRESH_COOKIE_NAME, path=settings.REFRESH_COOKIE_PATH, samesite="Lax"
    )


def session_response(user, http_status: int) -> Response:
    tokens = sessions.start_session(user)
    body = serializers.SessionSerializer({"access": tokens.access, "user": user}).data
    response = Response(body, status=http_status)
    set_refresh_cookie(response, tokens.refresh)
    return response


class PublicAuthView(APIView):
    """These views read or set the session cookie, so other sites may not call them."""

    authentication_classes = []
    permission_classes = [AllowAny]

    def get_authenticate_header(self, request):
        # Without this, REST Framework reports failed sign-ins as 403 instead of 401.
        return "Bearer"

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        origin = request.headers.get("Origin")
        if origin and origin not in settings.CORS_ALLOWED_ORIGINS:
            raise PermissionDenied("This origin is not allowed.")


class RegisterView(PublicAuthView):
    throttle_scope = "register"

    @extend_schema(
        request=serializers.RegisterSerializer, responses={201: serializers.SessionSerializer}
    )
    def post(self, request):
        data = serializers.RegisterSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        user = services.register_user(**data.validated_data)
        return session_response(user, status.HTTP_201_CREATED)


class LoginView(PublicAuthView):
    throttle_scope = "login"

    @extend_schema(request=serializers.LoginSerializer, responses=serializers.SessionSerializer)
    def post(self, request):
        data = serializers.LoginSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        user = authenticate(request, **data.validated_data)
        if user is None:
            audit.record("auth.login_failed")
            raise AuthenticationFailed("The email or password is incorrect.")
        audit.record("auth.login", actor_id=user.pk, target=user)
        return session_response(user, status.HTTP_200_OK)


class RefreshView(PublicAuthView):
    throttle_scope = "refresh"

    @extend_schema(request=None, responses=serializers.AccessSerializer)
    def post(self, request):
        try:
            tokens = sessions.rotate_session(request.COOKIES.get(settings.REFRESH_COOKIE_NAME, ""))
        except sessions.InvalidSession as exc:
            raise AuthenticationFailed("Please sign in again.") from exc
        response = Response({"access": tokens.access})
        if tokens.refresh:
            set_refresh_cookie(response, tokens.refresh)
        return response


class LogoutView(PublicAuthView):
    @extend_schema(request=None, responses={204: None})
    def post(self, request):
        sessions.end_session(request.COOKIES.get(settings.REFRESH_COOKIE_NAME, ""))
        response = Response(status=status.HTTP_204_NO_CONTENT)
        clear_refresh_cookie(response)
        return response


class ForgotPasswordView(PublicAuthView):
    throttle_scope = "password_reset"

    @extend_schema(request=serializers.ForgotPasswordSerializer, responses={202: None})
    def post(self, request):
        data = serializers.ForgotPasswordSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        services.request_password_reset(data.validated_data["email"])
        return Response(status=status.HTTP_202_ACCEPTED)


class ResetPasswordView(PublicAuthView):
    throttle_scope = "password_reset"

    @extend_schema(request=serializers.ResetPasswordSerializer, responses={204: None})
    @transaction.atomic
    def post(self, request):
        data = serializers.ResetPasswordSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        values = data.validated_data
        user = services.user_from_reset_link(values["uid"], values["token"])
        serializers.check_password_strength(values["password"], user, "password")
        services.set_new_password(user, values["password"])
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(RetrieveUpdateAPIView):
    serializer_class = serializers.UserSerializer
    http_method_names = ["get", "patch", "options"]

    def get_object(self):
        return self.request.user
