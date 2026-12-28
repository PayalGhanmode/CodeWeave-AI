from django.urls import path

from apps.agent_settings import views

urlpatterns = [
    path("models/", views.ModelSettingsView.as_view(), name="model-settings"),
    path("agents/", views.AgentListView.as_view(), name="agent-list"),
    path("agents/<slug:key>/", views.AgentDetailView.as_view(), name="agent-detail"),
    path("mcp-servers/", views.McpServerListView.as_view(), name="mcp-server-list"),
    path(
        "mcp-servers/<uuid:server_id>/",
        views.McpServerDetailView.as_view(),
        name="mcp-server-detail",
    ),
]
