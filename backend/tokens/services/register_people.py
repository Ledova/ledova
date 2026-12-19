from uuid import UUID

from django.apps import apps
from django.db.models import Q, Sum
from django.utils import timezone
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError

from companies.models import CompanyCapability, DeletionScope
from companies.services.company_deletion import (
    current_appointment,
    discard,
    follow_ups,
    related_rows,
    remove,
    stored_files,
)
from tokens.exceptions import RegisterChangeConflict, conflict_on_integrity
from tokens.models import (
    MemberAssociation,
    MemberAssociationRevocation,
    MemberInvitation,
    RegisterAllotment,
    RegisterAward,
    RegisterGrant,
    RegisterImport,
    RegisterMember,
    RegisterMemberCessation,
    RegisterMemberParticulars,
    RegisterPersonRegistration,
    RegisterPosition,
    RegisterTransfer,
)
from tokens.services.member_events import current_associations
from tokens.services.pending_deletion import RECORD_GONE
from tokens.services.register import _snapshot, imported_membership_dates
from tokens.services.register_authority import (
    current_register_reader,
    preparer_appointment,
    register_appointment,
    register_command,
    require_register_company,
)

PERSON_IN_USE = "Only a person with no shares and no register records naming them can be deleted."
NO_PERSON_PREPARER = "A current company administrator or preparer is required to delete this person."
NO_PERSON_ADMINISTRATOR = "A current company administrator is required to delete a person with record access."
PERSON_PARTS = (
    "RegisterMemberParticulars",
    "RegisterPersonRegistration",
    "RegisterParticularsChange",
)


def register_members(token, actor):
    return register_people(token.company_id, actor, token)


def register_people(company_id, actor, token=None):
    with _snapshot():
        members = list(RegisterMember.objects.filter(company_id=company_id).order_by("uuid"))
        held = {row.member_id: row for row in RegisterMemberParticulars.objects.filter(member__company_id=company_id)}
        positions = RegisterPosition.objects.filter(register__company_id=company_id)
        entered = {}
        cessations = {}
        if token:
            balances = dict.fromkeys(positions.values_list("member_id", flat=True), 0)
            imported_dates = imported_membership_dates(token)
            for member, shares, start in positions.filter(register__token=token).values_list(
                "member_id", "shares", "entered_on"
            ):
                balances[member] = shares
                if shares > 0:
                    entered[member] = imported_dates.get(str(member), start)
            cessations = dict(
                RegisterMemberCessation.objects.filter(register__token=token)
                .order_by("entry__sequence")
                .values_list("member_id", "ceased_on")
            )
        else:
            balances = dict(
                positions.values("member_id").annotate(total=Sum("shares")).values_list("member_id", "total")
            )
        awarded = set(RegisterAward.objects.filter(company_id=company_id).values_list("member", flat=True))
        recipients = set(
            RegisterAward.objects.readable_by(actor).filter(company_id=company_id).values_list("member", flat=True)
        )
        following = set(current_associations(company_id=company_id).values_list("member", flat=True))
        return {
            "award_recipients": [],
            "members": [
                {
                    "member": member.pk,
                    "name": held[member.pk].name if member.pk in held else None,
                    "residential_address": held[member.pk].residential_address if member.pk in held else None,
                    "current_shares": str(balances.get(member.pk, 0)),
                    "entered_on": entered.get(member.pk),
                    "last_ceased_on": cessations.get(member.pk),
                    "particulars_retained": member.pk in held,
                    "on_register": member.pk in balances,
                    "has_awards": member.pk in recipients,
                    "follows_profile": member.pk in following,
                }
                for member in members
                if member.pk in balances or member.pk not in awarded or member.pk in recipients
            ],
        }


def used_people(company_id):
    used = set(RegisterPosition.objects.filter(register__company_id=company_id).values_list("member_id", flat=True))
    used |= set(
        RegisterMemberCessation.objects.filter(member__company_id=company_id).values_list("member_id", flat=True)
    )
    for model in (RegisterAward, RegisterGrant, RegisterAllotment):
        used |= set(model.objects.filter(company_id=company_id).values_list("member", flat=True))
    for pair in RegisterTransfer.objects.filter(company_id=company_id).values_list("from_member", "to_member"):
        used |= set(pair)
    for members in RegisterImport.objects.filter(company_id=company_id).values_list("members", flat=True):
        used |= {UUID(str(row["member"])) for row in members if isinstance(row, dict) and row.get("member")}
    return used


def company_people(*, actor, company_id):
    require_register_company(actor, company_id)
    with register_command(actor, company_id, "register_people_read") as (company, actor, profile):
        current_register_reader(company, actor, profile)
        used = used_people(company.pk)
        if current_appointment(actor, company.pk, [CompanyCapability.ADMIN])[0] is None:
            used |= set(MemberInvitation.objects.filter(company=company).values_list("member", flat=True))
            used |= set(MemberAssociation.objects.filter(company=company).values_list("member", flat=True))
        members = register_people(company.pk, actor)["members"]
        for row in members:
            row["deletable"] = row["member"] not in used
        return {"company": company.pk, "members": members}


def person_rows(member):
    allowed = {apps.get_model("tokens", name) for name in PERSON_PARTS}
    rows = {RegisterMember: list(RegisterMember._base_manager.filter(pk=member.pk).values())}
    related_rows(rows, allowed, PERSON_IN_USE)
    return rows


def delete_person(*, actor, company_id, member_id):
    require_register_company(actor, company_id, [CompanyCapability.ADMIN, CompanyCapability.PREPARE])
    with register_command(actor, company_id, "register_person_delete") as (company, current, _profile):
        appointment, expires_at = preparer_appointment(current, company.pk, NO_PERSON_PREPARER)
        member = RegisterMember.objects.select_for_update().filter(pk=member_id, company=company).first()
        if member is None:
            raise NotFound(RECORD_GONE)
        invitations, associations = [
            list(model.objects.select_for_update().filter(company=company, member=member.pk).order_by("pk").values())
            for model in (MemberInvitation, MemberAssociation)
        ]
        if invitations or associations:
            appointment, expires_at = current_appointment(current, company.pk, [CompanyCapability.ADMIN])
            if appointment is None:
                raise PermissionDenied(NO_PERSON_ADMINISTRATOR)
        if member.pk in used_people(company.pk):
            raise ValidationError(PERSON_IN_USE)
        rows = person_rows(member)
        linked = [row["uuid"] for row in associations]
        rows[MemberInvitation] = invitations
        rows[MemberAssociation] = associations
        rows[MemberAssociationRevocation] = list(
            MemberAssociationRevocation.objects.select_for_update().filter(association_id__in=linked).values()
        )
        records = [str(identifier) for identifier in linked]
        files = stored_files(rows)
        remove(
            company_id=company.pk,
            actor_id=current.pk,
            appointment_id=appointment,
            scope=DeletionScope.PERSON,
            rows=follow_ups(rows, lambda data: Q(**{f"{data}__record__in": records})),
            expires_at=expires_at,
        )
    discard(files)


def add_person(*, actor, operation_id, company, appointment, member, name, residential_address):
    require_register_company(actor, company, [CompanyCapability.ADMIN, CompanyCapability.PREPARE])
    with register_command(actor, company, "register_person_add") as (company, actor, profile):
        source = register_appointment(company, actor, profile, appointment, CompanyCapability.PREPARE)
        expected = {
            "company_id": company.pk,
            "member_id": member,
            "name": name.strip(),
            "residential_address": residential_address.strip(),
            "preparing_appointment_id": source.pk,
            "submitted_by_id": actor.pk,
        }
        prior = RegisterPersonRegistration.objects.filter(pk=operation_id).first()
        if prior is not None:
            RegisterChangeConflict.ensure(prior, expected)
            return prior, False
        if RegisterMember.objects.filter(pk=member).exists():
            raise RegisterChangeConflict()
        with conflict_on_integrity():
            registration = RegisterPersonRegistration.objects.create(uuid=operation_id, **expected)
            RegisterMember.objects.create(uuid=member, company=company)
            RegisterMemberParticulars.objects.create(
                member_id=member,
                name=registration.name,
                residential_address=registration.residential_address,
                as_at=timezone.now().date(),
                source_registration=registration,
            )
        return registration, True
