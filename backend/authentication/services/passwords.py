from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework.exceptions import ValidationError


def validate_new_password(password, *, user, field):
    if not password.strip():
        raise ValidationError({field: ["Password may not be blank."]})
    try:
        validate_password(password, user=user)
    except DjangoValidationError as error:
        raise ValidationError({field: error.messages}) from None
