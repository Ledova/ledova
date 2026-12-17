from urllib.parse import urlsplit

from django.conf import settings
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.validators import URLValidator


def dashboard_origin(invalid, unavailable=None, *, strip=False):
    origin = settings.DASHBOARD_BASE_URL.strip() if strip else settings.DASHBOARD_BASE_URL
    origin = origin.rstrip("/")
    try:
        URLValidator(schemes=["https", "http"])(origin)
        parsed = urlsplit(origin)
    except (ValueError, DjangoValidationError):
        raise invalid from None
    local = settings.DEBUG and parsed.scheme == "http" and parsed.hostname in {"localhost", "127.0.0.1", "::1"}
    if (
        (parsed.scheme != "https" and not local)
        or not parsed.netloc
        or parsed.username is not None
        or parsed.password is not None
        or parsed.path
        or parsed.query
        or parsed.fragment
    ):
        raise unavailable or invalid
    return origin
