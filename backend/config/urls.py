from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView

from core.health import live, ready

api_v1 = [
    path("auth/", include("apps.accounts.urls")),
    path("organizations/", include("apps.organizations.urls")),
    path("notifications/", include("apps.notifications.urls")),
    path("schema/", SpectacularAPIView.as_view(), name="schema"),
]

urlpatterns = [
    path("api/v1/", include(api_v1)),
    path("health/live/", live, name="health-live"),
    path("health/ready/", ready, name="health-ready"),
]

handler404 = "core.exceptions.not_found"
handler500 = "core.exceptions.server_error"
