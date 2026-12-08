from operators.models import Operator
from shared.db import atomic
from shared.seeds.synthetic.clock import frozen
from shared.seeds.synthetic.identities import EMAIL_DOMAIN

OPERATOR_IDENTITY = {
    "legal_name": "Ledova Demo Operator Pty Ltd",
    "abn": "00000000000",
    "contact_email": f"operations@{EMAIL_DOMAIN}",
}


def seed_reference(plan):
    with atomic(), frozen(plan.now):
        operator = Operator.get()
        blank = {field: value for field, value in OPERATOR_IDENTITY.items() if not getattr(operator, field)}
        if not blank:
            return
        for field, value in blank.items():
            setattr(operator, field, value)
        operator.full_clean()
        operator.save()
