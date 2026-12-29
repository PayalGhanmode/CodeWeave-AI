from rest_framework import serializers

from apps.plans import services
from apps.plans.models import Plan, PlanTask


class PlanTaskSerializer(serializers.ModelSerializer):
    workflow_id = serializers.UUIDField(read_only=True, allow_null=True)
    workflow_status = serializers.CharField(source="workflow.status", read_only=True, default=None)
    pull_request_url = serializers.CharField(
        source="workflow.pull_request_url", read_only=True, default=""
    )
    is_stuck = serializers.SerializerMethodField()

    class Meta:
        model = PlanTask
        fields = [
            "id",
            "title",
            "description",
            "source",
            "status",
            "workflow_id",
            "workflow_status",
            "pull_request_url",
            "is_closed",
            "is_stuck",
        ]

    def get_is_stuck(self, task) -> bool:
        return services.is_stuck(task)


class PlanSerializer(serializers.ModelSerializer):
    repository_id = serializers.UUIDField(read_only=True)
    repository_name = serializers.CharField(source="repository.full_name", read_only=True)
    created_by = serializers.CharField(source="created_by.name", read_only=True)
    created_by_id = serializers.UUIDField(read_only=True)
    documents = serializers.SerializerMethodField()
    tasks = PlanTaskSerializer(many=True, read_only=True)

    class Meta:
        model = Plan
        fields = [
            "id",
            "name",
            "description",
            "documents",
            "repository_id",
            "repository_name",
            "created_by",
            "created_by_id",
            "created_at",
            "status",
            "summary",
            "error",
            "tasks",
        ]

    def get_documents(self, plan) -> list[str]:
        return [item["name"] for item in plan.documents]


class CreatePlanSerializer(serializers.Serializer):
    repository_id = serializers.UUIDField()
    name = serializers.CharField(max_length=120)
    description = serializers.CharField(max_length=30_000, allow_blank=True, default="")
    files = serializers.ListField(child=serializers.FileField(), default=list)
    allows_external_models = serializers.BooleanField()

    def validate_allows_external_models(self, value):
        if not value:
            raise serializers.ValidationError("Allow this first. The AI has to read the text.")
        return value


class EditTaskSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=120)
    description = serializers.CharField(min_length=20, max_length=10_000)
    source = serializers.CharField(max_length=300, allow_blank=True, default="")


class EditTasksSerializer(serializers.Serializer):
    tasks = EditTaskSerializer(many=True, max_length=30)
