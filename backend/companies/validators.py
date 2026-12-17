from contextlib import contextmanager

from django.core.exceptions import ValidationError
from django.db import IntegrityError
from rest_framework.exceptions import ValidationError as DRFValidationError

ACN_WEIGHTS = (8, 7, 6, 5, 4, 3, 2, 1)
ABN_WEIGHTS = (10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19)
ACN_LENGTH = 9
ABN_LENGTH = 11
ABN_MODULUS = 89

ACN_MALFORMED = "An ACN is exactly 9 digits."
ACN_CHECK_FAILED = "This is not a valid ACN: its last digit does not check out against the other eight."
ACN_ALREADY_REGISTERED = "This ACN is already registered."
REGISTERED_ACN_CONSTRAINT = "companies_registered_acn_unique"
ABN_MALFORMED = "An ABN is exactly 11 digits."
ABN_CHECK_FAILED = "This is not a valid ABN: it does not satisfy the ABN check."
ABN_DOES_NOT_CARRY_ACN = (
    "An Australian company's ABN is its ACN with two check digits in front, so its last 9 digits must be the ACN."
)


def digits_of(value) -> str:
    return str(value or "").replace(" ", "").replace("-", "")


def acn_check_digit(acn: str) -> int:
    total = sum(int(digit) * weight for digit, weight in zip(acn, ACN_WEIGHTS))
    return (10 - total % 10) % 10


def acn_is_valid(acn: str) -> bool:
    return len(acn) == ACN_LENGTH and acn.isdigit() and acn_check_digit(acn) == int(acn[-1])


def abn_is_valid(abn: str) -> bool:
    if len(abn) != ABN_LENGTH or not abn.isdigit():
        return False
    weighted = [int(digit) for digit in abn]
    weighted[0] -= 1
    return sum(digit * weight for digit, weight in zip(weighted, ABN_WEIGHTS)) % ABN_MODULUS == 0


def _checked_identifier(value, length, is_valid, error, malformed, failed):
    digits = digits_of(value)
    if len(digits) != length or not digits.isdigit():
        raise error(malformed)
    if not is_valid(digits):
        raise error(failed)
    return digits


def validate_acn(value) -> None:
    _checked_identifier(value, ACN_LENGTH, acn_is_valid, ValidationError, ACN_MALFORMED, ACN_CHECK_FAILED)


def validate_abn(value) -> None:
    _checked_identifier(value, ABN_LENGTH, abn_is_valid, ValidationError, ABN_MALFORMED, ABN_CHECK_FAILED)


def abn_carries_acn(abn: str, acn: str) -> bool:
    return digits_of(abn)[2:] == digits_of(acn)


def checked_acn(value):
    return _checked_identifier(value, ACN_LENGTH, acn_is_valid, DRFValidationError, ACN_MALFORMED, ACN_CHECK_FAILED)


def an_acn_no_registered_company_holds(value, other_than=None):
    from companies.models import Company, CompanyStatus
    from shared.db import use_operator

    acn = checked_acn(value)
    with use_operator():
        holders = Company.objects.filter(acn=acn).exclude(status=CompanyStatus.DRAFT)
        if other_than is not None:
            holders = holders.exclude(pk=other_than.pk)
        if holders.exists():
            raise DRFValidationError(ACN_ALREADY_REGISTERED)
    return acn


@contextmanager
def registered_acn_conflicts():
    try:
        yield
    except IntegrityError as error:
        constraint = getattr(getattr(error.__cause__, "diag", None), "constraint_name", None)
        if constraint == REGISTERED_ACN_CONSTRAINT:
            raise DRFValidationError({"acn": ACN_ALREADY_REGISTERED}) from None
        raise


def checked_abn(value):
    if not value:
        return value
    return _checked_identifier(value, ABN_LENGTH, abn_is_valid, DRFValidationError, ABN_MALFORMED, ABN_CHECK_FAILED)


def with_matching_identifiers(serializer, data):
    instance = serializer.instance
    acn = data.get("acn", getattr(instance, "acn", ""))
    abn = data.get("abn", getattr(instance, "abn", ""))
    if abn and acn and not abn_carries_acn(abn, acn):
        raise DRFValidationError({"abn": ABN_DOES_NOT_CARRY_ACN})
    return data
