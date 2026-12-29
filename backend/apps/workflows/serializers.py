from rest_framework import serializers

from apps.workflows.models import Workflow


class WorkflowSerializer(serializers.ModelSerializer):
    repository_id = serializers.UUIDField(read_only=True)
    repository_name = serializers.CharField(source="repository.full_name", read_only=True)
    created_by = serializers.CharField(source="created_by.name", read_only=True)

    class Meta:
        model = Workflow
        fields = [
            "id",
            "number",
            "title",
            "description",
            "repository_id",
            "repository_name",
            "target_branch",
            "status",
            "created_by",
            "created_at",
            "finished_at",
            "stages",
            "events",
        ]


class WorkflowDetailSerializer(WorkflowSerializer):
    """Adds the changed files, which are too large for lists."""

    class Meta(WorkflowSerializer.Meta):
        fields = [*WorkflowSerializer.Meta.fields, "changes"]


class CreateWorkflowSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=120)
    description = serializers.CharField(min_length=20, max_length=10_000)
    repository_id = serializers.UUIDField()
    target_branch = serializers.CharField(max_length=255)
