from django.urls import path

from apps.organizations import views

urlpatterns = [
    path("", views.OrganizationListView.as_view(), name="organization-list"),
    path("<uuid:organization_id>/members/", views.MemberListView.as_view(), name="member-list"),
    path(
        "<uuid:organization_id>/members/<uuid:membership_id>/",
        views.MemberDetailView.as_view(),
        name="member-detail",
    ),
]
