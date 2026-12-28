from django.contrib.auth import password_validation
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from apps.accounts.models import User


class LowercaseEmailField(serializers.EmailField):
    def to_internal_value(self, data):
        return super().to_internal_value(data).lower()


def check_password_strength(password: str, user: User, field: str) -> None:
    try:
        password_validation.validate_password(password, user)
    except DjangoValidationError as exc:
        raise serializers.ValidationError({field: exc.messages}) from exc


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "email", "name", "created_at"]
        read_only_fields = ["id", "email", "created_at"]

    created_at = serializers.DateTimeField(source="date_joined", read_only=True)


class RegisterSerializer(serializers.Serializer):
    email = LowercaseEmailField(max_length=254)
    name = serializers.CharField(max_length=80)
    password = serializers.CharField(max_length=128, write_only=True, trim_whitespace=False)

    def validate_email(self, value: str) -> str:
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError("An account with this email exists.")
        return value

    def validate(self, attrs):
        user = User(email=attrs["email"], name=attrs["name"])
        check_password_strength(attrs["password"], user, "password")
        return attrs


class LoginSerializer(serializers.Serializer):
    email = LowercaseEmailField(max_length=254)
    password = serializers.CharField(max_length=128, write_only=True, trim_whitespace=False)


class SessionSerializer(serializers.Serializer):
    access = serializers.CharField()
    user = UserSerializer()


class AccessSerializer(serializers.Serializer):
    access = serializers.CharField()


class ForgotPasswordSerializer(serializers.Serializer):
    email = LowercaseEmailField(max_length=254)


class ResetPasswordSerializer(serializers.Serializer):
    uid = serializers.CharField(max_length=128)
    token = serializers.CharField(max_length=128)
    password = serializers.CharField(max_length=128, write_only=True, trim_whitespace=False)
