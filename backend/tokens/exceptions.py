from contextlib import contextmanager

from django.db import IntegrityError
from rest_framework import status
from rest_framework.exceptions import APIException


@contextmanager
def conflict_on_integrity():
    try:
        yield
    except IntegrityError:
        raise RegisterChangeConflict() from None


def save_new(record):
    with conflict_on_integrity():
        record.save(force_insert=True)


class RegisterNotInitialized(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_detail = (
        "The stored register for this share class has not been opened yet. The company must apply its opening "
        "before holders can be listed or exported."
    )
    default_code = "register_not_initialized"
    expose_code = True


class RegisterChangeConflict(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_detail = "The register operation conflicts with its recorded identity or holdings."
    default_code = "register_change_conflict"

    @staticmethod
    def differs(record, expected):
        return any(getattr(record, key) != value for key, value in expected.items())

    @staticmethod
    def ensure(record, expected):
        if RegisterChangeConflict.differs(record, expected):
            raise RegisterChangeConflict()


class InvitationEmailUnavailable(APIException):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    default_detail = "Invitation email was not confirmed. Retry the original invitation."
    default_code = "invitation_email_unavailable"
    expose_code = True


class RegisterIntegrityError(Exception):
    pass
