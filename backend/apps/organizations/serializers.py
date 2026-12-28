from rest_framework import serializers

from apps.accounts.serializers import LowercaseEmailField
from apps.organizations.models import OrganizationMembership, Role


class OrganizationSerializer(serializers.ModelSerializer):
    """An organization as seen by one member, including that member's role."""

    id = serializers.UUIDField(source="organization.id", read_only=True)
    name = serializers.CharField(source="organization.name", max_length=120)
    slug = serializers.SlugField(source="organization.slug", read_only=True)

    class Meta:
        model = OrganizationMembership
        fields = ["id", "name", "slug", "role"]
        read_only_fields = ["role"]


class MemberSerializer(serializers.ModelSerializer):
    user_id = serializers.UUIDField(read_only=True)
    name = serializers.CharField(source="user.name", read_only=True)
    email = serializers.EmailField(source="user.email", read_only=True)

    class Meta:
        model = OrganizationMembership
        fields = ["id", "user_id", "name", "email", "role", "created_at"]
        read_only_fields = ["id", "created_at"]


class AddMemberSerializer(serializers.Serializer):
    email = LowercaseEmailField(max_length=254)
    role = serializers.ChoiceField(choices=Role.choices, default=Role.MEMBER)


class ChangeRoleSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=Role.choices)
