from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.generics import ListAPIView
from rest_framework.parsers import MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.organizations.services import get_membership
from apps.plans import serializers, services
from apps.plans.models import Plan


class PlanListView(ListAPIView):
    serializer_class = serializers.PlanSerializer
    parser_classes = [MultiPartParser]
    queryset = Plan.objects.none()

    def get_throttles(self):
        self.throttle_scope = "write_plan" if self.request.method == "POST" else None
        return super().get_throttles()

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return self.queryset
        membership = get_membership(self.request.user, self.kwargs["organization_id"])
        plans = membership.organization.plans.select_related("repository", "created_by")
        return plans.prefetch_related("tasks__workflow")

    @extend_schema(
        request=serializers.CreatePlanSerializer, responses={201: serializers.PlanSerializer}
    )
    def post(self, request, organization_id):
        data = serializers.CreatePlanSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        values = {**data.validated_data}
        del values["allows_external_models"]
        plan = services.create(user=request.user, organization_id=organization_id, **values)
        return Response(self.get_serializer(plan).data, status=status.HTTP_201_CREATED)


class PlanDetailView(APIView):
    @extend_schema(responses=serializers.PlanSerializer)
    def get(self, request, organization_id, plan_id):
        plan = services.get_plan(request.user, organization_id, plan_id)
        return Response(serializers.PlanSerializer(plan).data)

    @extend_schema(responses={204: None})
    def delete(self, request, organization_id, plan_id):
        services.delete(user=request.user, organization_id=organization_id, plan_id=plan_id)
        return Response(status=status.HTTP_204_NO_CONTENT)


class PlanTasksView(APIView):
    @extend_schema(request=serializers.EditTasksSerializer, responses=serializers.PlanSerializer)
    def patch(self, request, organization_id, plan_id):
        data = serializers.EditTasksSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        services.save_tasks(
            user=request.user,
            organization_id=organization_id,
            plan_id=plan_id,
            tasks=data.validated_data["tasks"],
        )
        plan = services.get_plan(request.user, organization_id, plan_id)
        return Response(serializers.PlanSerializer(plan).data)


class _ActionView(APIView):
    """One action on a plan, without any input."""

    @extend_schema(request=None, responses=serializers.PlanSerializer)
    def post(self, request, organization_id, plan_id):
        self.act(user=request.user, organization_id=organization_id, plan_id=plan_id)
        plan = services.get_plan(request.user, organization_id, plan_id)
        return Response(serializers.PlanSerializer(plan).data)


class PlanWriteView(_ActionView):
    throttle_scope = "write_plan"
    act = staticmethod(services.write_again)


class PlanStartView(_ActionView):
    throttle_scope = "create_workflow"
    act = staticmethod(services.start)


class PlanRetryView(_ActionView):
    throttle_scope = "create_workflow"
    act = staticmethod(services.retry_task)


class PlanSkipView(_ActionView):
    act = staticmethod(services.skip_task)
