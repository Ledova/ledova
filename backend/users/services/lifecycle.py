import logging
import re
from datetime import datetime, timedelta
from uuid import uuid4

from django.contrib.admin.models import LogEntry
from django.contrib.auth import get_user_model
from django.contrib.contenttypes.models import ContentType
from django.db import IntegrityError
from django.db.models import Q
from django.db.models.deletion import Collector, ProtectedError, RestrictedError
from django.utils import timezone
from rest_framework import serializers

from authentication.email import normalize_email
from authentication.managers.user import EmailLookupState
from authentication.models import TermsAcceptance
from authentication.services.sessions import (
    require_current_password,
    require_live_session,
    resolve_signup_email,
)
from authentication.services.tokens import TokenService
from companies.models import CompanyAppointment, CompanyAuthorityRequest
from shared.db import atomic, current_alias, use_operator
from users.models import (
    DeviceToken,
    Notification,
    UserAccount,
    UserPreferences,
    UserProfile,
)
from users.models.user_account import AccountRole

logger = logging.getLogger(__name__)


def delete_account(user, *, current_password, session_jti):
    with atomic():
        user.refresh_from_db(from_queryset=user.__class__.objects.select_for_update(no_key=True))
        require_live_session(session_jti, user_active=user.is_active)
        require_current_password(user, current_password)
        email = user.email
        erase_account(user)
    with use_operator():
        forget_admin_labels(user, email)


def forget_admin_labels(user, email):
    labels = Q(object_repr__iregex=rf"(^|\s){re.escape(email)}($|\s)")
    owned = (
        (user.__class__, {"pk": user.pk}),
        (UserProfile, {"user": user}),
        (UserAccount, {"user_profile__user": user}),
    )
    for model, scope in owned:
        records = [str(key) for key in model.objects.filter(**scope).values_list("pk", flat=True)]
        labels |= Q(content_type=ContentType.objects.get_for_model(model), object_id__in=records)
    LogEntry.objects.filter(labels).update(object_repr="Erased account")


def erase_account(user):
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
        verification = user.clear_email_verification()
        user.save(
            update_fields=[
                "email",
                "is_active",
                "is_email_verified",
                "password",
                *verification,
            ]
        )

        TokenService.revoke_all(user)
        DeviceToken.objects.filter(user=user).delete()
        Notification.objects.filter(user=user).delete()

        try:
            profile = UserProfile.objects.select_for_update(no_key=True).get(user=user)
            profile.full_name = "Deleted User"
            profile.residential_address = None
            profile.save(update_fields=["full_name", "residential_address", "updated_at"])
            UserPreferences.objects.filter(user_profile=profile).delete()
        except UserProfile.DoesNotExist:
            pass

        logger.info("Account successfully deleted")


def restart_signup(user, email, current_password):
    with atomic():
        account = (
            UserAccount.objects.select_for_update(no_key=True, of=("self",))
            .filter(user_profile__user_id=user.pk)
            .first()
        )
        user.refresh_from_db(from_queryset=user.__class__.objects.select_for_update(no_key=True))
        require_current_password(user, current_password)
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
        verification = user.clear_email_verification(sent_at=False)
        try:
            with atomic():
                user.save(update_fields=["email", "is_email_verified", *verification])
        except IntegrityError:
            raise serializers.ValidationError({"email": ["Email already registered"]}) from None
        profile.full_name = None
        profile.residential_address = None
        profile.save(update_fields=["full_name", "residential_address", "updated_at"])
        if account is not None:
            account.role = AccountRole.INVESTOR
            account.closure_notice_sent_at = None
            account.save(update_fields=["role", "closure_notice_sent_at", "updated_at"])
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

    data["account"] = (
        UserAccount.objects.filter(user_profile=profile)
        .values("uuid", "account_number", "account_type", "activation_date", "created_at")
        .first()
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
                UserAccount.objects.select_for_update(no_key=True).filter(user_profile_id=profile.pk).first()
                user = (
                    get_user_model()
                    .objects.select_for_update(no_key=True)
                    .filter(pk=profile.user_id, is_active=True)
                    .first()
                )
                if user is not None:
                    profile.refresh_from_db(from_queryset=UserProfile.objects.select_for_update(no_key=True))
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
                email = user.email
                erase_account(user)
                forget_admin_labels(user, email)
                removed += 1
                if removed >= 100:
                    break
    return removed
