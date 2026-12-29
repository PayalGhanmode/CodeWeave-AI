from django.urls import path

from apps.plans import views

urlpatterns = [
    path("", views.PlanListView.as_view(), name="plan-list"),
    path("<uuid:plan_id>/", views.PlanDetailView.as_view(), name="plan-detail"),
    path("<uuid:plan_id>/tasks/", views.PlanTasksView.as_view(), name="plan-tasks"),
    path("<uuid:plan_id>/write/", views.PlanWriteView.as_view(), name="plan-write"),
    path("<uuid:plan_id>/start/", views.PlanStartView.as_view(), name="plan-start"),
    path("<uuid:plan_id>/retry/", views.PlanRetryView.as_view(), name="plan-retry"),
    path("<uuid:plan_id>/skip/", views.PlanSkipView.as_view(), name="plan-skip"),
]
