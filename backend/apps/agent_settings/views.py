from django.conf import settings
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.generics import ListAPIView
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.agent_settings import serializers, services
from apps.agent_settings.models import OPTIONAL_AGENTS, McpServer
from apps.organizations.services import get_membership


def _models_body(instance) -> dict:
    data = serializers.ModelSettingsSerializer(instance).data
    return {**data, "has_api_key": bool(settings.GEMINI_API_KEY)}


def _agent_body(agent) -> dict:
    data = serializers.AgentSettingSerializer(agent).data
    return {**data, "is_required": agent.key not in OPTIONAL_AGENTS}


class ModelSettingsView(APIView):
    @extend_schema(responses=serializers.ModelSettingsSerializer)
    def get(self, request, organization_id):
        return Response(_models_body(services.get_model_settings(request.user, organization_id)))

    @extend_schema(
        request=serializers.ModelSettingsSerializer, responses=serializers.ModelSettingsSerializer
    )
    def patch(self, request, organization_id):
        current = services.get_model_settings(request.user, organization_id)
        data = serializers.ModelSettingsSerializer(current, data=request.data, partial=True)
        data.is_valid(raise_exception=True)
        services.save_model_settings(request.user, organization_id, data)
        return Response(_models_body(data.instance))


class AgentListView(APIView):
    @extend_schema(responses=OpenApiTypes.OBJECT)
    def get(self, request, organization_id):
        agents = services.list_agents(request.user, organization_id)
        return Response({"results": [_agent_body(agent) for agent in agents]})


class AgentDetailView(APIView):
    @extend_schema(
        request=serializers.AgentSettingSerializer, responses=serializers.AgentSettingSerializer
    )
    def patch(self, request, organization_id, key):
        agent = services.get_agent(request.user, organization_id, key)
        data = serializers.AgentSettingSerializer(agent, data=request.data, partial=True)
        data.is_valid(raise_exception=True)
        services.save_agent(request.user, organization_id, data)
        return Response(_agent_body(data.instance))


class McpServerListView(ListAPIView):
    serializer_class = serializers.McpServerSerializer
    queryset = McpServer.objects.none()

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return self.queryset
        membership = get_membership(self.request.user, self.kwargs["organization_id"])
        return membership.organization.mcp_servers.all()

    @extend_schema(responses={201: serializers.McpServerSerializer})
    def post(self, request, organization_id):
        data = self.get_serializer(data=request.data)
        data.is_valid(raise_exception=True)
        server = services.add_mcp_server(
            request.user,
            organization_id,
            name=data.validated_data["name"],
            endpoint=data.validated_data["endpoint"],
        )
        return Response(self.get_serializer(server).data, status=status.HTTP_201_CREATED)


class McpServerDetailView(APIView):
    @extend_schema(
        request=serializers.McpServerEnabledSerializer, responses=serializers.McpServerSerializer
    )
    def patch(self, request, organization_id, server_id):
        data = serializers.McpServerEnabledSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        server = services.set_mcp_server_enabled(
            request.user, organization_id, server_id, **data.validated_data
        )
        return Response(serializers.McpServerSerializer(server).data)

    @extend_schema(responses={204: None})
    def delete(self, request, organization_id, server_id):
        services.remove_mcp_server(request.user, organization_id, server_id)
        return Response(status=status.HTTP_204_NO_CONTENT)
