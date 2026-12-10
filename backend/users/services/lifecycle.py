import logging
from datetime import datetime, timedelta
from uuid import uuid4

from django.db import IntegrityError
from django.db.models import Q
from django.db.models.deletion import Collector, ProtectedError, RestrictedError
from django.utils import timezone
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed

from authentication.email import normalize_email
from authentication.managers.user import EmailLookupState
from authentication.models import TermsAcceptance
from authentication.services import TokenService
from authentication.services.sessions import resolve_signup_email
from companies.models import CompanyAppointment, CompanyAuthorityRequest
from shared.db import atomic, current_alias, use_operator
from users.models import (
    DeviceToken,
    FinancialProfile,
    Notification,
    UserAccount,
    UserPreferences,
    UserProfile,
)
from users.models.user_account import AccountRole
from users.services.accounts import lock_active_profile

logger = logging.getLogger(__name__)


def delete_account(user, *, current_password, session_jti):
    with atomic():
        user.refresh_from_db(from_queryset=user.__class__.objects.select_for_update(no_key=True))
        if not user.is_active or not TokenService.is_session_live(session_jti):
            raise AuthenticationFailed("Your session has expired. Sign in again.")
        if not user.check_password(current_password):
            raise serializers.ValidationError({"current_password": ["Current password is incorrect."]})
        _erase_account(user)


def _erase_account(user):
    with atomic():
        logger.info("Account deletion requested")

        user.refresh_from_db(from_queryset=user.__class__.objects.select_for_update(no_key=True))

        timestamp = datetime.now().strftime("%Y%m%d%H%M%S")
        tombstone = normalize_email(f"deleted_{user.id}_{timestamp}_{uuid4().hex}@deleted.invalid")
        if user.__class__.objects.resolve_email(tombstone).state is not EmailLookupState.ABSENT:
            raise serializers.ValidationError({"error": ["Account deletion could not be completed."]})
        user.email = tombstone
        user.is_active = False
        user.is_email_verified = False
        user.set_unusable_password()
        user.email_verification_token = None
        user.email_verification_sent_at = None
        user.email_verification_attempts = 0
        user.save(
            update_fields=[
                "email",
                "is_active",
                "is_email_verified",
                "password",
                "email_verification_token",
                "email_verification_sent_at",
                "email_verification_attempts",
            ]
        )

        TokenService.revoke_all(user)
        DeviceToken.objects.filter(user=user).delete()
        Notification.objects.filter(user=user).delete()

        try:
            profile = UserProfile.objects.select_for_update(no_key=True).get(user=user)
            for field, value in SIGNUP_ANSWERS.items():
                setattr(profile, field, value)
            profile.full_name = "Deleted User"
            profile.save(update_fields=[*SIGNUP_ANSWERS, "updated_at"])
            FinancialProfile.objects.filter(user_profile=profile).delete()
            UserPreferences.objects.filter(user_profile=profile).delete()
        except UserProfile.DoesNotExist:
            pass

        logger.info("Account successfully deleted")


SIGNUP_ANSWERS = {
    "full_name": None,
    "residential_address": None,
}


def restart_signup(user, email, current_password):
    with atomic():
        account = (
            UserAccount.objects.select_for_update(no_key=True, of=("self",))
            .filter(user_profile__user_id=user.pk)
            .first()
        )
        user.refresh_from_db(from_queryset=user.__class__.objects.select_for_update(no_key=True))
        if not user.check_password(current_password):
            raise serializers.ValidationError({"current_password": ["Current password is incorrect."]})
        profile = UserProfile.objects.select_for_update(no_key=True).get(user=user)
        if profile.is_signup_completed:
            raise serializers.ValidationError(
                {"email": ["Signup is complete, so this email can no longer be changed here."]}
            )
        if (
            CompanyAuthorityRequest.objects.filter(requester=user).exists()
            or CompanyAppointment.objects.filter(appointee=user).exists()
        ):
            raise serializers.ValidationError(
                {"email": ["Company setup has been submitted, so this email can no longer be changed."]}
            )
        destination, lookup = resolve_signup_email(email)
        if lookup.user is not None and lookup.user.pk == user.pk:
            raise serializers.ValidationError({"email": ["This is already your email address."]})
        if lookup.state is not EmailLookupState.ABSENT:
            raise serializers.ValidationError({"email": ["Email already registered"]})
        user.email = destination
        user.is_email_verified = False
        user.email_verification_token = None
        user.email_verification_attempts = 0
        try:
            with atomic():
                user.save(
                    update_fields=[
                        "email",
                        "is_email_verified",
                        "email_verification_token",
                        "email_verification_attempts",
                    ]
                )
        except IntegrityError:
            raise serializers.ValidationError({"email": ["Email already registered"]}) from None
        for field, value in SIGNUP_ANSWERS.items():
            setattr(profile, field, value)
        profile.save(update_fields=[*SIGNUP_ANSWERS, "updated_at"])
        if account is not None and account.role != AccountRole.INVESTOR:
            account.role = AccountRole.INVESTOR
            account.save(update_fields=["role", "updated_at"])
        FinancialProfile.objects.filter(user_profile=profile).delete()
        TokenService.revoke_all(user)
    logger.info("Signup restarted with a new email")
    return user


def export_account_data(user):
    logger.info("Data export requested")

    with use_operator():
        terms_acceptances = list(
            TermsAcceptance.objects.filter(user_id=user.pk)
            .order_by("created_at")
            .values("version", "statement", "created_at")
        )

    data = {
        "exported_at": timezone.now(),
        "user": {
            "email": user.email,
            "date_joined": user.date_joined,
            "is_email_verified": user.is_email_verified,
        },
        "profile": None,
        "financial_profile": None,
        "account": None,
        "terms_acceptances": terms_acceptances,
    }

    profile = getattr(user, "userprofile", None)
    if profile is None:
        return data

    data["profile"] = {
        "full_name": profile.full_name,
        "residential_address": profile.residential_address,
        "created_at": profile.created_at,
    }

    account = UserAccount.objects.filter(user_profile=profile).first()

    data["financial_profile"] = (
        FinancialProfile.objects.filter(user_profile=profile)
        .values(
            "occupation",
            "source_of_funds",
            "source_of_funds_other_text",
            "intended_use",
            "intended_use_other_text",
        )
        .first()
    )
    data["account"] = (
        UserAccount.objects.filter(pk=account.pk)
        .values("uuid", "account_number", "account_type", "activation_date", "created_at")
        .first()
        if account
        else None
    )

    logger.info("Data export completed")
    return data


def purge_abandoned_signups(now=None):
    cutoff = (now or timezone.now()) - timedelta(days=30)
    removed = 0
    with use_operator():
        candidates = (
            UserProfile.objects.filter(is_signup_completed=False, updated_at__lt=cutoff, user__date_joined__lt=cutoff)
            .filter(Q(user__last_login__isnull=True) | Q(user__last_login__lt=cutoff))
            .exclude(user__email__endswith="@deleted.invalid")
            .order_by("created_at", "pk")
            .iterator(chunk_size=100)
        )
        for profile in candidates:
            with atomic():
                user = lock_active_profile(profile)
                if (
                    user is None
                    or profile.is_signup_completed
                    or profile.updated_at >= cutoff
                    or user.date_joined >= cutoff
                    or (user.last_login is not None and user.last_login >= cutoff)
                ):
                    continue
                try:
                    collector = Collector(using=current_alias())
                    collector.collect([user])
                except (ProtectedError, RestrictedError):
                    continue
                _erase_account(user)
                removed += 1
                if removed >= 100:
                    break
    return removed
