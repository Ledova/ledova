from dataclasses import dataclass
from typing import Callable
from uuid import UUID, uuid5

from django.db import IntegrityError, connections
from django.utils import timezone
from rest_framework.exceptions import NotFound, ValidationError

from companies.models import CompanyCapability
from companies.services.administration import company_operation
from companies.services.authority_requests import _requester_principal
from shared.db import atomic, current_alias, use_operator
from tokens.exceptions import RegisterChangeConflict
from tokens.models import RegisterDecisionKind
from tokens.services.register_authority import (
    holds,
    register_appointment,
    register_command,
)
from users.models import UserProfile

CAPABILITY = {
    RegisterDecisionKind.APPROVE: CompanyCapability.APPROVE,
    RegisterDecisionKind.APPLY: CompanyCapability.APPLY,
    RegisterDecisionKind.REJECT: CompanyCapability.APPROVE,
}


def _named(name):
    return " ".join(name.split()).casefold()


def _nothing_to_check(actor, proposal, kind, appointment):
    return []


@dataclass(frozen=True)
class DecisionFamily:
    model: type
    decision_model: type
    field: str
    operation: str
    approved_function: str
    digest_function: str
    effect_requirements: Callable
    lock: Callable
    apply: Callable
    noun: str = ""
    completion_field: str = "complete_issue"
    completion_subject: str = "share issue"
    before_command: Callable = _nothing_to_check
    command: Callable | None = None

    @property
    def subject(self):
        return self.noun or self.operation.removeprefix("register_")

    @property
    def code(self):
        return self.subject.replace(" ", "_")


def _scalar(sql, params):
    with connections[current_alias()].cursor() as cursor:
        cursor.execute(sql, params)
        return cursor.fetchone()[0]


def _digest(family, proposal, kind, actor, appointment, reason):
    return _scalar(
        f"SELECT {family.digest_function}(%s, %s, %s, %s, %s)",
        [proposal.pk, kind, actor.pk, appointment.pk, reason],
    )


def _approved(family, proposal):
    return _scalar(f"SELECT {family.approved_function}(%s, clock_timestamp())", [proposal.pk])


def _check_kind(kind, reason):
    if kind not in RegisterDecisionKind.values:
        raise ValidationError("Choose approval, application or rejection.")
    if not isinstance(reason, str) or len(reason) > 1000:
        raise ValidationError("A rejection reason may have at most 1000 characters.")


def _requirements(family, proposal, kind, appointment, reason, checked):
    unmet = []
    if not holds(appointment, CAPABILITY[kind]):
        unmet.append("appointment_capability_required")
    if proposal.status != "submitted":
        unmet.append(f"{family.code}_decided")
    if kind == RegisterDecisionKind.REJECT:
        if not reason.strip():
            unmet.append("reason_required")
        return sorted(set(unmet))
    if reason:
        unmet.append("reason_not_allowed")
    if proposal.preparing_appointment_id is None:
        unmet.append("company_provided_evidence_required")
        return sorted(set(unmet))
    approved = _approved(family, proposal)
    if kind == RegisterDecisionKind.APPROVE and approved:
        unmet.append("already_approved")
    if kind == RegisterDecisionKind.APPLY and not approved:
        approvals = proposal.decisions.filter(kind=RegisterDecisionKind.APPROVE).exists()
        unmet.append("approval_lapsed" if approvals else "approval_required")
    if proposal.status == "submitted" and "appointment_capability_required" not in unmet:
        unmet.extend(family.effect_requirements(proposal))
        unmet.extend(checked)
    return sorted(set(unmet))


def _readable(family, actor, proposal_id):
    with use_operator(), _requester_principal(actor.pk):
        proposal = family.model.objects.register_readable_by(actor).filter(pk=proposal_id).first()
    if proposal is None:
        raise NotFound(f"Register {family.subject} not found.")
    return proposal


def _recorded_before(family, actor, idempotency_key):
    with use_operator(), _requester_principal(actor.pk):
        return family.decision_model.objects.filter(decided_by_id=actor.pk, idempotency_key=idempotency_key).exists()


def preview(family, details, *, actor, proposal_id, appointment, kind, reason):
    _check_kind(kind, reason)
    initial = _readable(family, actor, proposal_id)
    checked = family.before_command(actor, initial, kind, appointment)
    with company_operation(actor, initial.company_id, f"{family.operation}_preview"):
        proposal = family.model.objects.select_related("company").get(pk=initial.pk)
        current_actor = type(actor).objects.get(pk=actor.pk)
        profile = UserProfile.objects.filter(user=current_actor).first()
        source = register_appointment(proposal.company, current_actor, profile, appointment)
        unmet = _requirements(family, proposal, kind, source, reason, checked)
        return proposal, {
            "preview_digest": _digest(family, proposal, kind, current_actor, source, reason),
            "unmet_requirements": unmet,
            "can_decide": not unmet,
            **details(proposal),
        }


def _reject(proposal, actor, decision):
    proposal.status = "rejected"
    proposal.rejection_reason = decision.reason
    proposal.reviewed_by = actor
    proposal.reviewed_at = decision.decided_at
    proposal.save(update_fields=["status", "rejection_reason", "reviewed_by", "reviewed_at", "updated_at"])


def decide(family, *, actor, proposal_id, appointment, kind, idempotency_key, preview_digest, confirmation, reason):
    if confirmation is not True:
        raise ValidationError(f"Confirm the exact register {family.subject} decision.")
    _check_kind(kind, reason)
    initial = _readable(family, actor, proposal_id)
    recorded = _recorded_before(family, actor, idempotency_key)
    if recorded:
        checked = []
    else:
        checked = family.before_command(actor, initial, kind, appointment)
    command = (
        family.command(actor, initial, f"{family.operation}_{kind}", recorded)
        if family.command is not None
        else register_command(actor, initial.company_id, f"{family.operation}_{kind}")
    )
    with command as (
        company,
        current_actor,
        profile,
    ):
        prior = family.decision_model.objects.filter(decided_by=current_actor, idempotency_key=idempotency_key).first()
        if prior is not None:
            decided = getattr(prior, f"{family.field}_id")
            if getattr(prior, "completion_approval_appointment_id", None) is not None or (
                decided,
                prior.kind,
                prior.appointment_id,
                prior.reason,
                prior.digest,
            ) != (
                initial.pk,
                kind,
                UUID(str(appointment)),
                reason,
                preview_digest,
            ):
                raise RegisterChangeConflict()
            if not family.model.objects.register_readable_by(current_actor).filter(pk=decided).exists():
                raise NotFound(f"Register {family.subject} not found.")
            return family.model.objects.get(pk=decided)
        source = register_appointment(company, current_actor, profile, appointment)
        proposal = family.lock(initial)
        if _digest(family, proposal, kind, current_actor, source, reason) != preview_digest:
            raise RegisterChangeConflict()
        unmet = _requirements(family, proposal, kind, source, reason, checked)
        if unmet:
            raise ValidationError({"unmet_requirements": unmet})
        try:
            decision = family.decision_model.objects.create(
                **{family.field: proposal},
                kind=kind,
                decided_by=current_actor,
                appointment=source,
                idempotency_key=idempotency_key,
                digest=preview_digest,
                reason=reason,
                decided_at=timezone.now(),
            )
        except IntegrityError:
            raise RegisterChangeConflict() from None
        decision.refresh_from_db(fields=["decided_at"])
        if kind == RegisterDecisionKind.APPLY:
            family.apply(proposal, current_actor, decision)
        elif kind == RegisterDecisionKind.REJECT:
            _reject(proposal, current_actor, decision)
        return proposal


def _completion_digest(family, proposal, actor, approval, application):
    return _scalar(
        f"SELECT tokens_{family.operation}_completion_digest(%s, %s, %s, %s)",
        [proposal.pk, actor.pk, approval.pk, application.pk],
    )


def _completion_requirements(family, proposal, approval, application):
    unmet = set(_requirements(family, proposal, RegisterDecisionKind.APPROVE, approval, "", []))
    unmet.discard("already_approved")
    if not holds(application, CompanyCapability.APPLY):
        unmet.add("appointment_capability_required")
    return sorted(unmet)


def preview_issue(
    family, details, *, actor, proposal_id, appointment, kind, reason="", complete_issue=False, apply_appointment=None
):
    initial = _readable(family, actor, proposal_id)
    with register_command(actor, initial.company_id, f"{family.operation}_preview") as (
        company,
        current_actor,
        profile,
    ):
        proposal = family.lock(initial)
        if complete_issue:
            if kind != RegisterDecisionKind.APPROVE or reason:
                raise ValidationError("Completion requires approval without a rejection reason.")
            approval = register_appointment(company, current_actor, profile, appointment)
            application = register_appointment(company, current_actor, profile, apply_appointment or appointment)
            unmet = _completion_requirements(family, proposal, approval, application)
            return proposal, {
                family.completion_field: True,
                "apply_appointment": application.pk,
                "preview_digest": _completion_digest(family, proposal, current_actor, approval, application),
                "unmet_requirements": unmet,
                "can_decide": not unmet,
                **details(proposal),
            }
        return preview(
            family,
            details,
            actor=actor,
            proposal_id=proposal_id,
            appointment=appointment,
            kind=kind,
            reason=reason,
        )


def decide_issue(
    family,
    *,
    actor,
    proposal_id,
    appointment,
    kind,
    idempotency_key,
    preview_digest,
    confirmation,
    reason="",
    complete_issue=False,
    apply_appointment=None,
):
    try:
        if complete_issue:
            return _complete_issue(
                family,
                actor=actor,
                proposal_id=proposal_id,
                appointment=appointment,
                apply_appointment=apply_appointment or appointment,
                kind=kind,
                idempotency_key=idempotency_key,
                preview_digest=preview_digest,
                confirmation=confirmation,
                reason=reason,
            )
        return decide(
            family,
            actor=actor,
            proposal_id=proposal_id,
            appointment=appointment,
            kind=kind,
            idempotency_key=idempotency_key,
            preview_digest=preview_digest,
            confirmation=confirmation,
            reason=reason,
        )
    except IntegrityError:
        raise RegisterChangeConflict() from None


def _complete_issue(
    family,
    *,
    actor,
    proposal_id,
    appointment,
    apply_appointment,
    kind,
    idempotency_key,
    preview_digest,
    confirmation,
    reason,
):
    if confirmation is not True or kind != RegisterDecisionKind.APPROVE or reason:
        raise ValidationError(f"Confirm the exact approval and {family.completion_subject}.")
    initial = _readable(family, actor, proposal_id)
    with register_command(actor, initial.company_id, f"{family.operation}_complete") as (
        company,
        current_actor,
        profile,
    ):
        prior = family.decision_model.objects.filter(decided_by=current_actor, idempotency_key=idempotency_key).first()
        if prior is not None:
            if (
                getattr(prior, f"{family.field}_id"),
                prior.kind,
                prior.completion_approval_appointment_id,
                prior.appointment_id,
                prior.reason,
                prior.digest,
            ) != (
                initial.pk,
                RegisterDecisionKind.APPLY,
                UUID(str(appointment)),
                UUID(str(apply_appointment)),
                "",
                preview_digest,
            ):
                raise RegisterChangeConflict()
            if not family.model.objects.register_readable_by(current_actor).filter(pk=initial.pk).exists():
                raise NotFound(f"Register {family.subject} not found.")
            return family.model.objects.get(pk=initial.pk)
        approval = register_appointment(company, current_actor, profile, appointment)
        application = register_appointment(company, current_actor, profile, apply_appointment)
        proposal = family.lock(initial)
        if _completion_digest(family, proposal, current_actor, approval, application) != preview_digest:
            raise RegisterChangeConflict()
        unmet = _completion_requirements(family, proposal, approval, application)
        if unmet:
            raise ValidationError({"unmet_requirements": unmet})
        if not _approved(family, proposal):
            with company_operation(current_actor, company.pk, f"{family.operation}_approve"), atomic():
                family.decision_model.objects.create(
                    **{family.field: proposal},
                    kind=RegisterDecisionKind.APPROVE,
                    decided_by=current_actor,
                    appointment=approval,
                    idempotency_key=uuid5(UUID(str(idempotency_key)), f"{family.code}-completion-approval"),
                    digest=_digest(family, proposal, RegisterDecisionKind.APPROVE, current_actor, approval, ""),
                    reason="",
                    decided_at=timezone.now(),
                )
        with company_operation(current_actor, company.pk, f"{family.operation}_apply"), atomic():
            decision = family.decision_model.objects.create(
                **{family.field: proposal},
                kind=RegisterDecisionKind.APPLY,
                decided_by=current_actor,
                appointment=application,
                completion_approval_appointment=approval,
                idempotency_key=idempotency_key,
                digest=preview_digest,
                reason="",
                decided_at=timezone.now(),
            )
            decision.refresh_from_db(fields=["decided_at"])
            family.apply(proposal, current_actor, decision)
        return proposal
