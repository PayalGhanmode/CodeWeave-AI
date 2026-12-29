from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.generics import ListAPIView
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.organizations.services import get_membership
from apps.workflows import serializers, services
from apps.workflows.models import Workflow


class WorkflowListView(ListAPIView):
    serializer_class = serializers.WorkflowSerializer
    queryset = Workflow.objects.none()

    def get_throttles(self):
        self.throttle_scope = "create_workflow" if self.request.method == "POST" else None
        return super().get_throttles()

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return self.queryset
        membership = get_membership(self.request.user, self.kwargs["organization_id"])
        return membership.organization.workflows.select_related("repository", "created_by")

    @extend_schema(
        request=serializers.CreateWorkflowSerializer,
        responses={201: serializers.WorkflowSerializer},
    )
    def post(self, request, organization_id):
        data = serializers.CreateWorkflowSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        workflow = services.create(
            user=request.user, organization_id=organization_id, **data.validated_data
        )
        return Response(self.get_serializer(workflow).data, status=status.HTTP_201_CREATED)


class WorkflowDetailView(APIView):
    @extend_schema(responses=serializers.WorkflowDetailSerializer)
    def get(self, request, organization_id, workflow_id):
        workflow = services.get_workflow(request.user, organization_id, workflow_id)
        return Response(serializers.WorkflowDetailSerializer(workflow).data)

    @extend_schema(responses={204: None})
    def delete(self, request, organization_id, workflow_id):
        services.delete(user=request.user, organization_id=organization_id, workflow_id=workflow_id)
        return Response(status=status.HTTP_204_NO_CONTENT)


class WorkflowStartView(APIView):
    throttle_scope = "create_workflow"

    @extend_schema(request=None, responses={202: serializers.WorkflowSerializer})
    def post(self, request, organization_id, workflow_id):
        workflow = services.start(
            user=request.user, organization_id=organization_id, workflow_id=workflow_id
        )
        data = serializers.WorkflowSerializer(workflow).data
        return Response(data, status=status.HTTP_202_ACCEPTED)


class WorkflowCancelView(APIView):
    @extend_schema(request=None, responses=serializers.WorkflowSerializer)
    def post(self, request, organization_id, workflow_id):
        workflow = services.cancel(
            user=request.user, organization_id=organization_id, workflow_id=workflow_id
        )
        return Response(serializers.WorkflowSerializer(workflow).data)


class DecisionView(APIView):
    @extend_schema(request=serializers.DecisionSerializer, responses=serializers.WorkflowSerializer)
    def post(self, request, organization_id, workflow_id):
        data = serializers.DecisionSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        workflow = services.decide(
            user=request.user,
            organization_id=organization_id,
            workflow_id=workflow_id,
            decision=data.validated_data["type"],
            comment=data.validated_data["comment"],
            change_hash=data.validated_data["change_hash"],
        )
        return Response(serializers.WorkflowSerializer(workflow).data)


class CommentView(APIView):
    throttle_scope = "create_workflow"

    @extend_schema(request=serializers.CommentSerializer, responses={204: None})
    def post(self, request, organization_id, workflow_id):
        data = serializers.CommentSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        services.add_comment(
            user=request.user,
            organization_id=organization_id,
            workflow_id=workflow_id,
            **data.validated_data,
        )
        return Response(status=status.HTTP_204_NO_CONTENT)
