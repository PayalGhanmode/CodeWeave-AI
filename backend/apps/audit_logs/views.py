from django.contrib.auth import get_user_model
from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.audit_logs.models import AuditLog
from apps.organizations.services import get_membership

RECENT = 30


class ActivitySerializer(serializers.Serializer):
    id = serializers.UUIDField()
    action = serializers.CharField()
    actor_id = serializers.UUIDField(allow_null=True)
    actor_name = serializers.CharField()
    name = serializers.CharField(allow_blank=True)
    target_id = serializers.CharField()
    created_at = serializers.DateTimeField()


class ActivityView(APIView):
    """What people recently did in one organization."""

    @extend_schema(responses=ActivitySerializer(many=True))
    def get(self, request, organization_id):
        get_membership(request.user, organization_id)
        entries = AuditLog.objects.filter(organization_id=organization_id)
        entries = list(entries.order_by("-created_at")[:RECENT])
        people = {str(entry.actor_id) for entry in entries if entry.actor_id}
        people |= {entry.metadata["user_id"] for entry in entries if "user_id" in entry.metadata}
        users = get_user_model().objects.filter(pk__in=people).values_list("pk", "name")
        names = {str(pk): name for pk, name in users}
        rows = [
            {
                "id": entry.pk,
                "action": entry.action,
                "actor_id": entry.actor_id,
                "actor_name": names.get(str(entry.actor_id), "Someone"),
                "name": entry.metadata.get("name") or names.get(entry.metadata.get("user_id"), ""),
                "target_id": entry.target_id,
                "created_at": entry.created_at,
            }
            for entry in entries
        ]
        return Response({"results": ActivitySerializer(rows, many=True).data})
