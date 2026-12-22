import re
from datetime import timedelta

from django.contrib.admin.models import LogEntry
from django.contrib.auth import get_user_model
from django.contrib.contenttypes.models import ContentType
from django.db.models import Q
from django.template.loader import render_to_string
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError

from companies.models import Company, CompanyAppointment
from companies.services.company_deletion import (
    SHARED,
    delete_closed_account_company,
    other_administrators,
)
from integrations.sendgrid_email import sendgrid_client
from operators.models import Operator
from shared.db import atomic, use_operator
from shared.urls import dashboard_origin
from tokens.models import MemberAssociation
from users.models import UserAccount
from users.models.user_account import AccountStatus
from users.services.lifecycle import erase_account

NOTICE_PERIOD = timedelta(days=14)
SUPERUSER_ONLY = "Only a current superuser can erase an account."
STAFF_ACCOUNT = "This is a staff account. Remove its staff access first."
APPROVED = "This account is approved. Change its status from Active first."
ERASED = "This account is already erased."
BLOCKED = (
    "This account is blocked, so its owner could not sign in to download anything. Unblock it, then send the notice."
)
NOT_NOTIFIED = "Email the closure notice first."
NO_DASHBOARD = "The dashboard address is not configured, so the notice was not sent."
CHANGED = "The account changed while the email was being sent, so no notice was recorded. Check it and try again."
NOT_SENT = "The email could not be sent, so no notice was recorded."


def _require_closable(account):
    user = account.user_profile.user
    if user.email.endswith("@deleted.invalid"):
        raise ValidationError(ERASED)
    if user.is_staff or user.is_superuser:
        raise ValidationError(STAFF_ACCOUNT)
    if account.account_status == AccountStatus.ACTIVE:
        raise ValidationError(APPROVED)


def send_closure_notice(account):
    _require_closable(account)
    user = account.user_profile.user
    if not user.is_active:
        raise ValidationError(BLOCKED)
    sent_at = timezone.now()
    context = {
        "closes_on": f"{sent_at + NOTICE_PERIOD:%d %B %Y}".lstrip("0"),
        "sign_in_url": f"{dashboard_origin(ValidationError(NO_DASHBOARD))}/signin",
        "contact_email": Operator.get().contact_email,
    }
    result = sendgrid_client.send_email(
        to_email=user.email,
        subject="Your Ledova account will be closed",
        html_content=render_to_string("email/closure_notice.html", context),
        text_content=render_to_string("email/closure_notice.txt", context),
    )
    if result.get("success") is not True:
        raise ValidationError(NOT_SENT)
    with atomic():
        current = UserAccount.objects.select_for_update(no_key=True, of=("self",)).get(pk=account.pk)
        recipient = get_user_model().objects.select_for_update(no_key=True).get(pk=user.pk)
        if recipient.email != user.email or current.account_status == AccountStatus.ACTIVE:
            raise ValidationError(CHANGED)
        current.closure_notice_sent_at = sent_at
        current.save(update_fields=["closure_notice_sent_at", "updated_at"])


def withdraw_closure_notice(account):
    if account.user_profile.user.email.endswith("@deleted.invalid"):
        raise ValidationError(ERASED)
    if account.closure_notice_sent_at is None:
        raise ValidationError("This account has no closure notice.")
    UserAccount.objects.filter(pk=account.pk).update(closure_notice_sent_at=None)


def closure_summary(account):
    user = account.user_profile.user
    owned = list(Company.objects.filter(owner=user).order_by("name"))
    for company in owned:
        appointees = CompanyAppointment.objects.filter(company=company, revocation__isnull=True)
        members = MemberAssociation.objects.filter(company=company, current=True)
        people = {*appointees.values_list("appointee", flat=True), *members.values_list("user", flat=True)}
        company.other_people = len(people - {user.pk})
    appointed = CompanyAppointment.objects.current_of(user, at=timezone.now()).values("company_id")
    linked = MemberAssociation.objects.filter(user=user, current=True).values("company_id")
    return {
        "companies": owned,
        "connections": list(
            Company.objects.filter(Q(pk__in=appointed) | Q(pk__in=linked)).exclude(owner=user).order_by("name")
        ),
    }


def _require_erasable(account):
    _require_closable(account)
    if account.closure_notice_sent_at is None:
        raise ValidationError(NOT_NOTIFIED)
    ready = account.closure_notice_sent_at + NOTICE_PERIOD
    if ready > timezone.now():
        raise ValidationError(
            f"The notice gives this person until {ready:%d %B %Y, %H:%M} UTC. Erase the account then."
        )


def require_erasable(account):
    _require_erasable(account)
    for company in closure_summary(account)["companies"]:
        if other_administrators(company).exists():
            raise ValidationError(SHARED.format(company=company.name))


def _locked_erasable(account_id):
    account = UserAccount.objects.select_for_update(no_key=True, of=("self",)).get(pk=account_id)
    _require_erasable(account)
    return account


def _forget_admin_labels(account, email):
    labels = Q(object_repr__iregex=rf"(^|\s){re.escape(email)}($|\s)")
    for record in (account, account.user_profile, account.user_profile.user):
        labels |= Q(content_type=ContentType.objects.get_for_model(record), object_id=str(record.pk))
    LogEntry.objects.filter(labels).update(object_repr="Erased account")


def erase_unconnected_account(*, staff, account_id):
    with use_operator():
        if not get_user_model().objects.filter(pk=staff.pk, is_active=True, is_superuser=True).exists():
            raise PermissionDenied(SUPERUSER_ONLY)
        account = UserAccount.objects.select_related("user_profile__user").get(pk=account_id)
        require_erasable(account)
        user = account.user_profile.user
        companies = closure_summary(account)["companies"]
        for company in companies:
            delete_closed_account_company(
                staff=staff, owner=user, company_id=company.pk, recheck=lambda: _locked_erasable(account_id)
            )
        with atomic():
            _locked_erasable(account_id)
            user = get_user_model().objects.select_for_update(no_key=True).get(pk=user.pk)
            if Company.objects.filter(owner=user).exists():
                raise ValidationError("This person has just added a company. Check it, then erase the account again.")
            email = user.email
            erase_account(user)
            _forget_admin_labels(account, email)
    return len(companies)
