from django.urls import path

from apps.workflows import views

urlpatterns = [
    path("", views.WorkflowListView.as_view(), name="workflow-list"),
    path("<uuid:workflow_id>/", views.WorkflowDetailView.as_view(), name="workflow-detail"),
    path("<uuid:workflow_id>/start/", views.WorkflowStartView.as_view(), name="workflow-start"),
    path("<uuid:workflow_id>/cancel/", views.WorkflowCancelView.as_view(), name="workflow-cancel"),
]
