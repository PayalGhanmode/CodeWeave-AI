from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework import serializers, status
from rest_framework.generics import ListAPIView
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.notifications.models import Notification


class NotificationSerializer(serializers.ModelSerializer):
    organization_id = serializers.UUIDField(read_only=True)

    class Meta:
        model = Notification
        fields = ["id", "organization_id", "title", "text", "link", "read_at", "created_at"]


class NotificationListView(ListAPIView):
    serializer_class = NotificationSerializer

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Notification.objects.none()
        user = self.request.user
        # Former members no longer see what happened in an organization.
        return user.notifications.filter(organization__memberships__user=user)


class NotificationsReadView(APIView):
    @extend_schema(request=None, responses={204: None})
    def post(self, request):
        request.user.notifications.filter(read_at=None).update(read_at=timezone.now())
        return Response(status=status.HTTP_204_NO_CONTENT)
