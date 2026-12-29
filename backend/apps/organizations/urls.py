from django.urls import include, path

from apps.audit_logs.views import ActivityView
from apps.organizations import views

organization = [
    path("members/", views.MemberListView.as_view(), name="member-list"),
    path("members/<uuid:membership_id>/", views.MemberDetailView.as_view(), name="member-detail"),
    path("activity/", ActivityView.as_view(), name="activity"),
    path("repositories/", include("apps.repositories.urls")),
    path("workflows/", include("apps.workflows.urls")),
    path("plans/", include("apps.plans.urls")),
    path("settings/", include("apps.agent_settings.urls")),
]

urlpatterns = [
    path("", views.OrganizationListView.as_view(), name="organization-list"),
    path("<uuid:organization_id>/", include(organization)),
]
