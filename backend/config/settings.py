"""Settings read from the environment. Defaults are the safe production choice."""

import os
from datetime import timedelta
from pathlib import Path

from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parent.parent


def env_required(name: str) -> str:
    value = os.environ.get(name, "")
    if not value:
        raise ImproperlyConfigured(f"The {name} environment variable is required.")
    return value


def env_bool(name: str, default: bool = False) -> bool:
    return os.environ.get(name, str(default)).strip().lower() in {"1", "true", "yes"}


def env_list(name: str) -> list[str]:
    return [item.strip() for item in os.environ.get(name, "").split(",") if item.strip()]


DEBUG = env_bool("DJANGO_DEBUG")
SECRET_KEY = env_required("DJANGO_SECRET_KEY")
ALLOWED_HOSTS = env_list("DJANGO_ALLOWED_HOSTS")

INSTALLED_APPS = [
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "corsheaders",
    "rest_framework",
    "drf_spectacular",
    "apps.accounts",
    "apps.organizations",
    "apps.audit_logs",
    "apps.notifications",
    "apps.repositories",
    "apps.workflows",
    "apps.plans",
    "apps.agent_settings",
]

MIDDLEWARE = [
    "core.middleware.RequestIdMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"
ASGI_APPLICATION = "config.asgi.application"
TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "APP_DIRS": True,
    }
]

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "HOST": os.environ.get("DATABASE_HOST", "localhost"),
        "PORT": os.environ.get("DATABASE_PORT", "5432"),
        "NAME": os.environ.get("DATABASE_NAME", "codeweave"),
        "USER": os.environ.get("DATABASE_USER", "codeweave"),
        "PASSWORD": env_required("DATABASE_PASSWORD"),
        "OPTIONS": {"sslmode": os.environ.get("DATABASE_SSLMODE", "prefer")},
    }
}
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

REDIS_URL = os.environ.get("REDIS_URL", "redis://localhost:6379").rstrip("/")
CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.redis.RedisCache",
        "LOCATION": f"{REDIS_URL}/1",
    }
}

CELERY_BROKER_URL = f"{REDIS_URL}/0"
CELERY_TASK_IGNORE_RESULT = True
CELERY_TASK_TIME_LIMIT = 60
CELERY_BROKER_CONNECTION_RETRY_ON_STARTUP = True
CELERY_BEAT_SCHEDULE = {
    # Skipped while the worker is busy, so that these do not pile up.
    "advance-plans": {
        "task": "apps.plans.tasks.advance_plans",
        "schedule": 60,
        "options": {"expires": 50},
    }
}

AUTH_USER_MODEL = "accounts.User"
PASSWORD_HASHERS = [
    "django.contrib.auth.hashers.Argon2PasswordHasher",
    "django.contrib.auth.hashers.PBKDF2PasswordHasher",
]
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
        "OPTIONS": {"min_length": 10},
    },
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]
PASSWORD_RESET_TIMEOUT = 60 * 60

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_PARSER_CLASSES": ["rest_framework.parsers.JSONParser"],
    "DEFAULT_PAGINATION_CLASS": "core.pagination.DefaultCursorPagination",
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "DEFAULT_THROTTLE_CLASSES": [
        "rest_framework.throttling.UserRateThrottle",
        "rest_framework.throttling.ScopedRateThrottle",
    ],
    "DEFAULT_THROTTLE_RATES": {
        "user": "600/min",
        "login": "10/min",
        "register": "10/hour",
        "password_reset": "5/hour",
        "refresh": "60/min",
        "add_member": "30/hour",
        "github": "120/min",
        "github_search": "30/min",
        "index_repository": "30/hour",
        "code_search": "60/min",
        "create_workflow": "30/hour",
        "write_plan": "20/hour",
    },
    "EXCEPTION_HANDLER": "core.exceptions.exception_handler",
    "NUM_PROXIES": int(os.environ.get("TRUSTED_PROXY_COUNT", "0")),
}

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=10),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=14),
    "UPDATE_LAST_LOGIN": False,
}
REFRESH_COOKIE_NAME = "cw_refresh"
REFRESH_COOKIE_PATH = "/api/v1/auth/"
# Two tabs may refresh at the same moment. Within this window the previous token is not
# treated as stolen.
REFRESH_REUSE_GRACE_SECONDS = 10

SPECTACULAR_SETTINGS = {
    "TITLE": "CodeWeave AI API",
    "VERSION": "1.0.0",
    "SERVE_INCLUDE_SCHEMA": False,
    "ENUM_NAME_OVERRIDES": {
        "ChatModelEnum": "apps.agent_settings.models.ChatModel",
        "WorkflowStatusEnum": "apps.workflows.models.WorkflowStatus",
        "PlanStatusEnum": "apps.plans.models.PlanStatus",
        "PlanTaskStatusEnum": "apps.plans.models.PlanTaskStatus",
    },
}

FRONTEND_URL = os.environ.get("FRONTEND_URL", "http://localhost:5173").rstrip("/")
CORS_ALLOWED_ORIGINS = env_list("ALLOWED_ORIGINS")
CORS_ALLOW_CREDENTIALS = True

# Optional. Raises GitHub's limit from 60 to 5000 requests an hour.
GITHUB_TOKEN = os.environ.get("GITHUB_TOKEN", "")
GITHUB_PUBLISH_TOKEN = os.environ.get("GITHUB_PUBLISH_TOKEN", "").strip()
SANDBOX_HOST = os.environ.get("SANDBOX_HOST", "sandbox:8080")
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "").strip()

EMAIL_HOST = os.environ.get("EMAIL_URL_HOST", "")
EMAIL_PORT = int(os.environ.get("EMAIL_URL_PORT") or "587")
EMAIL_HOST_USER = os.environ.get("EMAIL_URL_USER", "")
EMAIL_HOST_PASSWORD = os.environ.get("EMAIL_URL_PASSWORD", "")
EMAIL_USE_TLS = True
EMAIL_TIMEOUT = 15
EMAIL_BACKEND = (
    "django.core.mail.backends.smtp.EmailBackend"
    if EMAIL_HOST
    else "django.core.mail.backends.console.EmailBackend"
)
DEFAULT_FROM_EMAIL = os.environ.get("DEFAULT_FROM_EMAIL", "CodeWeave AI <no-reply@localhost>")

SECURE_COOKIES = not DEBUG
if not DEBUG:
    SECURE_SSL_REDIRECT = True
    SECURE_REDIRECT_EXEMPT = [r"^health/"]
    SECURE_HSTS_SECONDS = 60 * 60 * 24 * 30
    if REST_FRAMEWORK["NUM_PROXIES"]:
        SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

LANGUAGE_CODE = "en-us"
TIME_ZONE = "UTC"
USE_TZ = True

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {"json": {"()": "core.logging.JsonFormatter"}},
    "handlers": {"console": {"class": "logging.StreamHandler", "formatter": "json"}},
    "root": {"handlers": ["console"], "level": "INFO"},
}
