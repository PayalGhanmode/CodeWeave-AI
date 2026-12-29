from rest_framework import serializers

from apps.workflows.models import Workflow


class WorkflowSerializer(serializers.ModelSerializer):
    repository_id = serializers.UUIDField(read_only=True)
    repository_name = serializers.CharField(source="repository.full_name", read_only=True)
    created_by = serializers.CharField(source="created_by.name", read_only=True)
    created_by_id = serializers.UUIDField(read_only=True)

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
            "created_by_id",
            "created_at",
            "finished_at",
            "stages",
            "events",
            "pull_request_url",
        ]


class WorkflowDetailSerializer(WorkflowSerializer):
    """Adds the changed files and results, which are too large for lists."""

    change_hash = serializers.CharField(read_only=True)
    publish_branch = serializers.CharField(read_only=True)

    class Meta(WorkflowSerializer.Meta):
        fields = [
            *WorkflowSerializer.Meta.fields,
            "changes",
            "results",
            "comments",
            "change_hash",
            "publish_branch",
        ]


class CreateWorkflowSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=120)
    description = serializers.CharField(min_length=20, max_length=10_000)
    repository_id = serializers.UUIDField()
    target_branch = serializers.CharField(max_length=255)


class DecisionSerializer(serializers.Serializer):
    type = serializers.ChoiceField(choices=["approve", "reject", "request_changes"])
    comment = serializers.CharField(max_length=2000, allow_blank=True, default="")
    change_hash = serializers.CharField(max_length=64)


class CommentSerializer(serializers.Serializer):
    path = serializers.CharField(max_length=1000)
    body = serializers.CharField(max_length=2000)
