from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.generics import ListAPIView
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.organizations import serializers, services
from apps.organizations.models import OrganizationMembership


class OrganizationListView(ListAPIView):
    serializer_class = serializers.OrganizationSerializer

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return OrganizationMembership.objects.none()
        return self.request.user.memberships.select_related("organization")

    @extend_schema(responses={201: serializers.OrganizationSerializer})
    def post(self, request):
        data = self.get_serializer(data=request.data)
        data.is_valid(raise_exception=True)
        membership = services.create_organization(
            owner=request.user, name=data.validated_data["organization"]["name"]
        )
        return Response(self.get_serializer(membership).data, status=status.HTTP_201_CREATED)


class MemberListView(ListAPIView):
    serializer_class = serializers.MemberSerializer
    queryset = OrganizationMembership.objects.none()

    def get_throttles(self):
        # Limits how quickly someone could test which emails have accounts.
        self.throttle_scope = "add_member" if self.request.method == "POST" else None
        return super().get_throttles()

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return self.queryset
        membership = services.get_membership(self.request.user, self.kwargs["organization_id"])
        return membership.organization.memberships.select_related("user")

    @extend_schema(
        request=serializers.AddMemberSerializer, responses={201: serializers.MemberSerializer}
    )
    def post(self, request, organization_id):
        data = serializers.AddMemberSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        membership = services.add_member(
            user=request.user, organization_id=organization_id, **data.validated_data
        )
        return Response(
            serializers.MemberSerializer(membership).data, status=status.HTTP_201_CREATED
        )


class MemberDetailView(APIView):
    @extend_schema(request=serializers.ChangeRoleSerializer, responses=serializers.MemberSerializer)
    def patch(self, request, organization_id, membership_id):
        data = serializers.ChangeRoleSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        membership = services.change_role(
            user=request.user,
            organization_id=organization_id,
            membership_id=membership_id,
            role=data.validated_data["role"],
        )
        return Response(serializers.MemberSerializer(membership).data)

    @extend_schema(responses={204: None})
    def delete(self, request, organization_id, membership_id):
        services.remove_member(
            user=request.user, organization_id=organization_id, membership_id=membership_id
        )
        return Response(status=status.HTTP_204_NO_CONTENT)
