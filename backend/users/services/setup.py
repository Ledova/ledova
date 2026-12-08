import logging

from shared.db import atomic
from users.models import UserAccount, UserPreferences, UserProfile

logger = logging.getLogger(__name__)


@atomic()
def ensure_defaults(user):
    profile, _ = UserProfile.objects.get_or_create(user=user)

    account = getattr(profile, "user_account", None)
    if account is None:
        account = UserAccount.objects.create(account_number=f"ACC-{user.id:06d}", user_profile=profile)
        logger.info(f"Created account {account.uuid} for user {user.pk}")

    preferences, _ = UserPreferences.objects.get_or_create(user_profile=profile)

    logger.info(f"Defaults ready for user {user.pk}: Account {account.uuid}")
    return profile, account, preferences
