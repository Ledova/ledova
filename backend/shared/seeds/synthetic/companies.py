from companies.models import Company, CompanyStatus
from companies.services.company import register_company
from shared.db import atomic
from shared.seeds.synthetic.clock import frozen


def apply_company(plan, owner, owner_name):
    company = _register(plan, owner, owner_name)
    if plan.activated_at:
        with atomic(), frozen(plan.activated_at):
            company.status = CompanyStatus.ACTIVE
            company.activated_at = plan.activated_at
            company.lifecycle_revision += 1
            company.save(update_fields=["status", "activated_at", "lifecycle_revision", "updated_at"])


def _details(plan):
    return {
        "trading_name": plan.trading_name,
        "company_type": plan.company_type,
        "abn": plan.abn,
        "phone": plan.phone,
        "address_line_1": plan.address_line_1,
        "address_line_2": plan.address_line_2,
        "city": plan.city,
        "state": plan.state,
        "postcode": plan.postcode,
        "country": "Australia",
        "description": plan.description,
        "industry": plan.industry,
        "founded_year": plan.founded_year,
    }


def _register(plan, owner, owner_name):
    if plan.existing:
        company = Company.objects.exclude(status=CompanyStatus.DRAFT).get(acn=plan.acn, owner=owner)
        Company.objects.filter(pk=company.pk).update(
            name=plan.name,
            status=CompanyStatus.DRAFT,
            lifecycle_revision=0,
            created_at=plan.registered_at,
            updated_at=plan.registered_at,
            **_details(plan),
        )
        return Company.objects.get(pk=company.pk)
    first, _, last = owner_name.partition(" ")
    with atomic(), frozen(plan.registered_at):
        return register_company(owner, plan.name, plan.acn, {"first_name": first, "last_name": last}, **_details(plan))
