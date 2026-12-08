from typing import NamedTuple

from companies.models import Company
from operators.models import Operator

OPERATOR_IDENTITY_FIELDS = ("name", "legal_name", "abn", "contact_email")

OPERATOR_INCOMPLETE = "Fill in {fields} on the operator row."
OPERATOR_COMPLETE = "Identity and contact details are recorded."

REGISTRANT_NOTE = (
    "This records who keeps the register on this deployment. It does not decide who carries the section 168 "
    "obligation."
)


class HealthCheck(NamedTuple):

    label: str
    ok: bool
    detail: str


class Registrant(NamedTuple):

    company: str
    acn: str
    registrant: str


def _identity_check(operator: Operator) -> HealthCheck:
    missing = [field for field in OPERATOR_IDENTITY_FIELDS if not getattr(operator, field)]
    if missing:
        return HealthCheck("Operator row", False, OPERATOR_INCOMPLETE.format(fields=", ".join(missing)))
    return HealthCheck("Operator row", True, OPERATOR_COMPLETE)


def configuration_health() -> list[HealthCheck]:
    operator = Operator.get()
    return [_identity_check(operator)]


def registrants() -> list[Registrant]:
    keeper = Operator.get()
    name = keeper.legal_name or keeper.name
    return [
        Registrant(company.display_name, company.acn, name) for company in Company.objects.active().order_by("name")
    ]
