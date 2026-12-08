import hashlib
from datetime import timedelta

from django.contrib.auth import get_user_model

from shared.db import atomic, use_migrate
from shared.seeds.synthetic import keys
from shared.seeds.synthetic.clock import frozen
from users.models import (
    DeviceToken,
    FinancialProfile,
    UserAccount,
    UserPreferences,
    UserProfile,
)
from users.services.setup import ensure_defaults

User = get_user_model()


def create_identity(person, seeded):
    user = User.objects.filter(email=person.email).first()
    if user is not None:
        return _adopt_identity(person, user, seeded)
    with atomic(), frozen(person.joined_at):
        user = User.objects.create_user(
            email=person.email,
            password=None,
            is_active=True,
            is_email_verified=person.email_verified_at is not None,
            email_verification_sent_at=person.joined_at + timedelta(seconds=6),
            date_joined=person.joined_at,
        )
        if person.email_verified_at is None:
            code = int.from_bytes(keys.secret("email-code", person.key)[:4], "big") % 1_000_000
            user.email_verification_token = hashlib.sha256(f"{user.pk}:{code:06d}".encode()).hexdigest()
            user.email_verification_attempts = 1
            user.save(update_fields=["email_verification_token", "email_verification_attempts"])
        _, account, _ = ensure_defaults(user)
    seeded.users[person.key] = user
    seeded.accounts[person.key] = account
    return user


def _adopt_identity(person, user, seeded):
    with atomic():
        User.objects.filter(pk=user.pk).update(
            date_joined=person.joined_at, email_verification_sent_at=person.joined_at + timedelta(seconds=6)
        )
        profile, account, preferences = ensure_defaults(user)
        UserProfile.objects.filter(pk=profile.pk).update(created_at=person.joined_at)
        UserAccount.objects.filter(pk=account.pk).update(created_at=person.joined_at)
        UserPreferences.objects.filter(pk=preferences.pk).update(created_at=person.joined_at)
    seeded.users[person.key] = user
    seeded.accounts[person.key] = account
    return user


def apply_person(person, seeded):
    user = seeded.users[person.key]
    with use_migrate(), atomic():
        profile = UserProfile.objects.get(user=user)
        account = profile.user_account
        _sign_up(person, profile, account)
        _financial_profile(person, profile)
        for device in person.devices:
            _device(device, user)
        if person.last_login:
            User.objects.filter(pk=user.pk).update(last_login=person.last_login)
        if person.status_changed_at:
            with frozen(person.status_changed_at):
                account.account_status = person.account_status
                account.save(update_fields=["account_status", "updated_at"])


def _sign_up(person, profile, account):
    if person.email_verified_at is None:
        return
    if person.signup_step != "account-type":
        with frozen(person.email_verified_at + timedelta(minutes=2)):
            account.role = person.role
            account.save(update_fields=["role", "updated_at"])
    if person.profiled:
        profile.full_name = person.full_name
        profile.residential_address = person.address
    if person.signup_completed_at:
        profile.terms_and_conditions = True
        profile.is_signup_completed = True
    with frozen(person.signup_completed_at or person.email_verified_at + timedelta(minutes=6)):
        profile.save()


def _financial_profile(person, profile):
    financial = person.financial
    if financial is None:
        return
    with frozen(financial.at):
        FinancialProfile.objects.update_or_create(
            user_profile=profile,
            defaults={
                "occupation": financial.occupation,
                "source_of_funds": list(financial.source_of_funds),
                "source_of_funds_other_text": financial.source_other or None,
                "intended_use": financial.intended_use,
                "intended_use_other_text": financial.intended_other or None,
            },
        )


def _device(device, user):
    with frozen(device.registered_at):
        token = DeviceToken.objects.create(
            user=user, push_token=device.token, device_type=device.device_type, is_active=False
        )
    DeviceToken.objects.filter(pk=token.pk).update(last_used_at=device.last_used_at)
