from urllib.parse import urlsplit

from django.core.validators import URLValidator
from rest_framework import serializers

from apps.agent_settings.models import AgentSetting, McpServer, ModelSettings


class ModelSettingsSerializer(serializers.ModelSerializer):
    token_budget = serializers.IntegerField(min_value=50_000, max_value=5_000_000)

    class Meta:
        model = ModelSettings
        fields = ["primary_model", "fallback_model", "token_budget"]

    def validate(self, attrs):
        primary = attrs.get("primary_model", self.instance.primary_model)
        fallback = attrs.get("fallback_model", self.instance.fallback_model)
        if primary == fallback:
            raise serializers.ValidationError(
                {"fallback_model": ["Choose a different model than the main one."]}
            )
        return attrs


class AgentSettingSerializer(serializers.ModelSerializer):
    max_steps = serializers.IntegerField(min_value=1, max_value=50)

    class Meta:
        model = AgentSetting
        fields = ["key", "is_enabled", "model", "max_steps"]
        read_only_fields = ["key"]


class McpServerSerializer(serializers.ModelSerializer):
    endpoint = serializers.CharField(max_length=300, validators=[URLValidator(schemes=["https"])])

    class Meta:
        model = McpServer
        fields = ["id", "name", "endpoint", "is_enabled", "created_at"]

    def validate_endpoint(self, value: str) -> str:
        parts = urlsplit(value)
        if parts.username or parts.password:
            raise serializers.ValidationError("Leave user names and passwords out of the address.")
        return value


class McpServerEnabledSerializer(serializers.Serializer):
    is_enabled = serializers.BooleanField()
