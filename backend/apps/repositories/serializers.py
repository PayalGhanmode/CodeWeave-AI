import re

from rest_framework import serializers

from apps.repositories.models import Repository

GITHUB_NAME = re.compile(r"^[A-Za-z0-9-]+/(?!\.{1,2}$)[A-Za-z0-9._-]+$")


class RepositorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Repository
        fields = [
            "id",
            "full_name",
            "description",
            "avatar_url",
            "html_url",
            "language",
            "default_branch",
            "stars",
            "open_issues",
            "pushed_at",
            "synced_at",
            "allows_external_models",
            "index_status",
            "index_error",
            "indexed_at",
            "indexed_sha",
            "index_stats",
            "created_at",
        ]


class ConnectSerializer(serializers.Serializer):
    full_name = serializers.RegexField(GITHUB_NAME, max_length=200)
    allows_external_models = serializers.BooleanField(default=False)


class ModelAccessSerializer(serializers.Serializer):
    allows_external_models = serializers.BooleanField()


class SearchSerializer(serializers.Serializer):
    q = serializers.CharField(max_length=200)


class CodeSearchSerializer(serializers.Serializer):
    query = serializers.CharField(max_length=300)


class TreeQuerySerializer(serializers.Serializer):
    ref = serializers.CharField(max_length=255, required=False)


class FileQuerySerializer(TreeQuerySerializer):
    path = serializers.CharField(max_length=1000)

    def validate_path(self, value: str) -> str:
        if value.startswith("/") or {".", ".."} & set(value.split("/")):
            raise serializers.ValidationError("This path is not valid.")
        return value
