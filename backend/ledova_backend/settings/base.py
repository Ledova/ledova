import os
from pathlib import Path

from ledova_backend.environment import read_bool

BASE_DIR = Path(__file__).resolve().parent.parent.parent

SECRET_KEY = os.environ["SECRET_KEY"]
DEBUG = read_bool("DEBUG", default=False)
ALLOWED_HOSTS = os.getenv("DJANGO_ALLOWED_HOSTS", "").split(",")

MIGRATION_ONLY_APPS = (
    "assets",
    "blockchain",
    "compliance",
    "documents",
    "feature_flags",
    "portfolios",
    "shareholders",
    "wallets",
    "whitelist",
)

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "procrastinate.contrib.django",
    "rest_framework",
    "rest_framework_simplejwt",
    "rest_framework_simplejwt.token_blacklist",
    "corsheaders",
    "django_filters",
    "drf_spectacular",
    "storages",
    "operators",
    "authentication",
    "users",
    "integrations",
    "companies",
    "tokens",
    "shared",
    *MIGRATION_ONLY_APPS,
]

MIDDLEWARE = [
    "shared.middleware.HealthCheckMiddleware",
    "shared.db.middleware.DatabaseIdentityMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "ledova_backend.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "shared" / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "ledova_backend.wsgi.application"
ASGI_APPLICATION = "ledova_backend.asgi.application"
DATA_UPLOAD_MAX_MEMORY_SIZE = 2_621_440

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

USE_X_FORWARDED_HOST = True
USE_X_FORWARDED_PORT = True


REDIS_URL = os.environ.get("REDIS_URL", "redis://redis:6379/0")

CACHES = {
    "default": {
        "BACKEND": "shared.cache.SharedRedisCache",
        "LOCATION": REDIS_URL,
        "KEY_PREFIX": "ledova",
        "OPTIONS": {"socket_connect_timeout": 2, "socket_timeout": 2},
    }
}


OPERATOR_NAME = os.environ.get("OPERATOR_NAME") or "Ledova operator"


FORMER_MEMBER_RETENTION_DAYS = int(os.environ.get("FORMER_MEMBER_RETENTION_DAYS", "2557"))
