import hashlib
import json
import re
from datetime import timedelta
from smtplib import SMTPException

from django.core.mail import BadHeaderError
from django.db import connections
from django.db.models import BooleanField, F, Func, Value
from django.shortcuts import get_object_or_404
from django.template.loader import render_to_string
from django.utils import timezone
from django.utils.crypto import constant_time_compare, salted_hmac
from django.utils.http import urlsafe_base64_encode
from rest_framework.exceptions import NotFound, ValidationError

from authentication.email import normalize_email
from companies.constants import TEAM_INVITATION_DEFAULT_DAYS, TEAM_INVITATION_MAX_DAYS
from companies.models import CompanyCapability
from companies.services.administration import company_operation
from companies.services.authority_requests import _require_requester
from companies.services.team import administered_companies
from integrations.sendgrid_email import sendgrid_client
from shared.db import current_alias, scalar
from shared.urls import dashboard_origin
from tokens.exceptions import (
    InvitationEmailUnavailable,
    RegisterChangeConflict,
    conflict_on_integrity,
)
from tokens.models import (
    MemberAssociation,
    MemberAssociationRevocation,
    MemberInvitation,
    RegisterAward,
    RegisterEntry,
    RegisterMemberCessation,
    RegisterPosition,
)
from tokens.services.former_holders import retention_cutoff
from tokens.services.ownership import _ownership_summary
from tokens.services.register import (
    _snapshot,
    _stored_register,
    imported_membership_dates,
)
from tokens.services.register_authority import register_appointment, register_command
from tokens.services.register_awards import award_quantities_many
from tokens.services.register_events import with_company_event_dates
from tokens.services.register_particulars import apply_profile
from users.models import UserAccount

NOT_FOUND = "Member association or retained company record not found."


def _query(function, *values):
    result = scalar(f"SELECT {function}({', '.join(['%s'] * len(values))})", values)
    return json.loads(result) if isinstance(result, str) and result.startswith("{") else result


def _identity(company, member):
    identity = _query("tokens_member_identity", company, member)
    if identity is None:
        raise NotFound(NOT_FOUND)
    return identity


def company_administered(queryset, actor):
    if not actor.is_authenticated:
        return queryset.none()
    return queryset.filter(company_id__in=administered_companies(actor))


def own_associations(queryset, actor):
    if not actor.is_authenticated:
        return queryset.none()
    return queryset.annotate(
        access_current=Func(
            F("uuid"), Value(actor.pk), function="tokens_member_association_current", output_field=BooleanField()
        )
    ).filter(access_current=True)


def issue_invitation(
    *, actor, operation_id, company, appointment, member, intended_email, code, acceptance_deadline=None
):
    intended_email = normalize_email(intended_email)
    with register_command(actor, company, "member_invitation_issue") as (issuer, current, profile):
        source = register_appointment(issuer, current, profile, appointment, CompanyCapability.ADMIN)
        existing = MemberInvitation.objects.filter(pk=operation_id).first()
        values = {
            "company_id": issuer.pk,
            "member": member,
            "issued_by_id": current.pk,
            "appointment_id": source.pk,
            "intended_email": intended_email,
        }
        if existing is not None:
            RegisterChangeConflict.ensure(existing, values)
            if acceptance_deadline is not None and existing.acceptance_deadline != acceptance_deadline:
                raise RegisterChangeConflict()
            return existing, False
        snapshot = _identity(issuer.pk, member)
        if MemberAssociation.objects.filter(company=issuer, member=member, current=True).exists():
            raise ValidationError("Revoke the existing member association before issuing another invitation.")
        now = timezone.now()
        deadline = acceptance_deadline or now + timedelta(days=TEAM_INVITATION_DEFAULT_DAYS)
        if not now < deadline <= now + timedelta(days=TEAM_INVITATION_MAX_DAYS):
            raise ValidationError({"acceptance_deadline": "Choose a future deadline within 30 days."})
        with conflict_on_integrity():
            invitation = MemberInvitation.objects.create(
                uuid=operation_id,
                source_snapshot=snapshot,
                acceptance_deadline=deadline,
                code_sha256=hashlib.sha256(code.encode()).hexdigest(),
                **values,
            )
        return invitation, True


def send_invitation_email(*, actor, **values):
    proof = salted_hmac("tokens.member_email_invitation", str(values["operation_id"]), algorithm="sha256").digest()
    code = urlsafe_base64_encode(proof)
    origin = dashboard_origin(
        InvitationEmailUnavailable("The configured dashboard URL is invalid."),
        InvitationEmailUnavailable("Invitation email is unavailable. Ask the operator to configure the dashboard URL."),
        strip=True,
    )
    invitation_url = f"{origin}/member-invitation#{code}"
    invitation, created = issue_invitation(actor=actor, code=code, **values)
    with register_command(actor, invitation.company_id, "member_invitation_issue") as (
        company,
        current,
        profile,
    ):
        register_appointment(company, current, profile, values["appointment"], CompanyCapability.ADMIN)
        if not constant_time_compare(invitation.code_sha256, hashlib.sha256(code.encode()).hexdigest()):
            raise RegisterChangeConflict()
        if (
            MemberAssociation.objects.filter(company=company, member=invitation.member, current=True).exists()
            or getattr(invitation, "association", None)
            or invitation.acceptance_deadline <= timezone.now()
            or not _query("tokens_member_invitation_current", invitation.pk)
        ):
            raise ValidationError("This invitation is no longer pending. Create a new invitation if access is needed.")
        html = render_to_string(
            "tokens/member_invitation.html",
            {
                "company": company.name,
                "member": invitation.source_snapshot["name"],
                "invitation_url": invitation_url,
                "deadline": invitation.acceptance_deadline,
            },
        )
        try:
            result = sendgrid_client.send_email(
                to_email=invitation.intended_email,
                subject=f"{company.name} invited you to view your shares",
                html_content=html,
                text_content=(
                    f"{company.name} invited you to view {invitation.source_snapshot['name']}'s share records.\n\n"
                    f"View invitation: {invitation_url}\n\n"
                    f"Sign in with {invitation.intended_email} and review the invitation before accepting.\n"
                    f"This invitation expires on {invitation.acceptance_deadline.isoformat()}."
                ),
            )
        except (OSError, SMTPException, BadHeaderError):
            raise InvitationEmailUnavailable() from None
        if result.get("success") is not True:
            raise InvitationEmailUnavailable()
    return invitation, created


def invitation_status(invitation):
    association = getattr(invitation, "association", None)
    if association:
        return "accepted" if association.current else "revoked"
    if invitation.acceptance_deadline <= timezone.now():
        return "expired"
    return "pending" if _query("tokens_member_invitation_current", invitation.pk) else "unavailable"


def has_pending_invitation(email):
    candidates = MemberInvitation.objects.filter(
        intended_email=email, association__isnull=True, acceptance_deadline__gt=timezone.now()
    )
    return any(invitation_status(invitation) == "pending" for invitation in candidates)


def _require_intended_recipient(invitation, recipient):
    if normalize_email(recipient.email) != invitation.intended_email:
        raise ValidationError("This invitation names a different recipient.")


def preview_invitation(*, actor, code):
    _require_requester(actor)
    invitation = get_object_or_404(
        MemberInvitation.objects.select_related("company", "association"),
        code_sha256=hashlib.sha256(code.encode()).hexdigest(),
    )
    _require_intended_recipient(invitation, actor)
    association = getattr(invitation, "association", None)
    if association:
        if not association.current or association.user_id != actor.pk:
            raise ValidationError("This association is unavailable. Ask the company for a new invitation.")
        if not _query("tokens_member_association_current", association.pk, actor.pk):
            raise ValidationError("This member association is no longer current.")
        status = "accepted"
    else:
        if invitation.acceptance_deadline <= timezone.now():
            raise ValidationError("This invitation has expired. Ask the company for a new invitation.")
        if not _query("tokens_member_invitation_current", invitation.pk):
            raise ValidationError("The company invitation or its recorded member identity is no longer current.")
        if MemberAssociation.objects.filter(
            company_id=invitation.company_id, member=invitation.member, current=True
        ).exists():
            raise ValidationError("This member is already linked. Ask the company to review their access.")
        status = "pending"
    return {
        "company": {"uuid": invitation.company_id, "name": invitation.company.name},
        "member": {"uuid": invitation.member, "name": invitation.source_snapshot["name"]},
        "intended_email": invitation.intended_email,
        "acceptance_deadline": invitation.acceptance_deadline,
        "status": status,
    }


def accept_invitation(*, actor, code, user_account, confirmation):
    _require_requester(actor)
    if confirmation is not True or re.fullmatch(r"[A-Za-z0-9_-]{43}", code or "") is None:
        raise ValidationError("Confirm the invitation using the code supplied by the company.")
    digest = hashlib.sha256(code.encode()).hexdigest()
    invitation = get_object_or_404(MemberInvitation, code_sha256=digest)
    with register_command(actor, invitation.company_id, "member_invitation_accept") as (company, current, profile):
        _require_requester(current)
        invitation = MemberInvitation.objects.select_for_update().get(pk=invitation.pk)
        account = get_object_or_404(
            UserAccount.objects.select_for_update(), pk=user_account, user_profile__user=current
        )
        _require_intended_recipient(invitation, current)
        existing = MemberAssociation.objects.filter(invitation=invitation).first()
        if existing is not None:
            RegisterChangeConflict.ensure(existing, {"user_id": current.pk, "user_account_id": account.pk})
            if not existing.current:
                raise ValidationError("This association was revoked. Ask the company for a new invitation.")
            return existing
        if invitation.acceptance_deadline <= timezone.now():
            raise ValidationError("This invitation has expired. Ask the company for a new invitation.")
        if not _query("tokens_member_invitation_current", invitation.pk):
            raise ValidationError("The company invitation or its recorded member identity is no longer current.")
        scalar("SELECT set_config('app.member_invitation_code', %s, true)", [code])
        with conflict_on_integrity():
            association = MemberAssociation.objects.create(
                invitation=invitation,
                company=company,
                member=invitation.member,
                user=current,
                user_account=account,
                accepted_email=invitation.intended_email,
            )
            with connections[current_alias()].cursor() as cursor:
                cursor.execute("SET CONSTRAINTS tokens_member_association_commit IMMEDIATE")
        apply_profile(current, profile, association)
        return association


def revoke_association(*, actor, association_id, appointment, idempotency_key, reason):
    subject = get_object_or_404(company_administered(MemberAssociation.objects.all(), actor), pk=association_id)
    with register_command(actor, subject.company_id, "member_association_revoke") as (
        company,
        current,
        profile,
    ):
        source = register_appointment(company, current, profile, appointment, CompanyCapability.ADMIN)
        subject = MemberAssociation.objects.select_for_update().get(pk=subject.pk)
        values = {
            "association_id": subject.pk,
            "revoked_by_id": current.pk,
            "appointment_id": source.pk,
            "reason": reason,
        }
        existing = MemberAssociationRevocation.objects.filter(
            revoked_by=current, idempotency_key=idempotency_key
        ).first()
        if existing:
            RegisterChangeConflict.ensure(existing, values)
            return subject
        if not subject.current:
            raise RegisterChangeConflict()
        with conflict_on_integrity():
            MemberAssociationRevocation.objects.create(idempotency_key=idempotency_key, **values)
            subject.current = False
            subject.save(update_fields=["current", "updated_at"])
        return subject


def own_record(association, *, actor):
    with company_operation(actor, association.company_id, "member_record_read"), _snapshot():
        result = own_associations(MemberAssociation.objects.all(), actor).filter(pk=association.pk).first()
        if result is None:
            raise NotFound(NOT_FOUND)
        return _own_record(result)


def _member_class_row(association, position):
    entered_on = position.entered_on
    if position.shares == 0:
        ceased_on = (
            RegisterMemberCessation.objects.filter(member_id=association.member, entry_id=position.last_entry_id)
            .values_list("ceased_on", flat=True)
            .first()
            or position.last_entry.effective_on
        )
        if ceased_on is None or ceased_on < retention_cutoff():
            return None
        paid = None
        entered_on = imported_membership_dates(position.register.token).get(str(association.member), entered_on)
    else:
        ceased_on = None
        register = _stored_register(position.register.token)
        row = next((row for row in register["rows"] if row["member"] == str(association.member)), None)
        paid = row["amount_paid"] if row else None
        entered_on = row["entered_on"] if row else entered_on
    return {
        "uuid": position.register.token_id,
        "name": position.register.token.name,
        "symbol": position.register.token.symbol,
        "shares": position.shares,
        "entered_on": entered_on,
        "ceased_on": ceased_on,
        "amount_paid": paid,
    }


def _member_class_rows(association):
    classes = []
    for position in RegisterPosition.objects.filter(
        member_id=association.member, register__company=association.company
    ).select_related("register__token", "last_entry"):
        row = _member_class_row(association, position)
        if row is not None:
            classes.append(row)
    return classes


def _award_row(award, quantities):
    return {
        "uuid": award.pk,
        "token": award.token_id,
        "shares": award.shares,
        "terms_on": award.terms_on,
        "terms": award.terms,
        "schedule": award.schedule,
        **quantities,
        "vestings": [
            {"uuid": fact.pk, "shares": fact.shares, "vested_on": fact.vested_on} for fact in award.vestings.all()
        ],
        "ends": [
            {
                "uuid": fact.pk,
                "unvested_shares": fact.unvested_shares,
                "vested_shares": fact.vested_shares,
                "company_event_on": fact.company_event_on,
                "reason": fact.reason,
                "created_at": fact.created_at,
            }
            for fact in award.ends.all()
        ],
        "vesting_reversals": [
            {
                "uuid": fact.pk,
                "vesting": fact.vesting_id,
                "reversed_shares": fact.reversed_shares,
                "company_event_on": fact.company_event_on,
                "reason": fact.reason,
                "created_at": fact.created_at,
            }
            for fact in award.vesting_reversals.all()
        ],
    }


def _member_award_rows(association):
    awards = list(
        RegisterAward.objects.filter(company=association.company, member=association.member).prefetch_related(
            "vestings", "ends", "vesting_reversals"
        )
    )
    quantities = award_quantities_many(awards)
    return [_award_row(award, quantities[award.pk]) for award in awards]


def _own_record(association):
    identity = _identity(association.company_id, association.member)
    return {
        "uuid": association.pk,
        "member": association.member,
        "company": {"uuid": association.company_id, "name": association.company.name, "acn": association.company.acn},
        **identity,
        "identity_source": "company_recorded",
        "classes": _member_class_rows(association),
        "awards": _member_award_rows(association),
        "ownership": (
            _ownership_summary(association.company, member_id=association.member)
            if association.company.share_ownership_with_members
            else None
        ),
    }


def own_entries(association, token):
    member = str(association.member)
    entries = RegisterEntry.objects.filter(
        register__company_id=association.company_id, register__token_id=token, changes__contains=[{"member": member}]
    ).order_by("sequence")
    rows = list(
        with_company_event_dates(entries).values(
            "uuid",
            "sequence",
            "kind",
            "effective_on",
            "company_event_on",
            "created_at",
            "corrects",
            "changes",
            corrected_by=F("correction__pk"),
        )
    )
    for row in rows:
        changes = row.pop("changes")
        row["delta"] = sum(int(change["shares"]) for change in changes if change["member"] == member)
    return {"entries": rows}
