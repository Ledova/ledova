from django.conf import settings

from authentication.services.signup_access import may_register_company
from companies.models import Company
from shared.db import use_operator


def may_represent_company(account):
    if not settings.SIGNUP_INVITE_ONLY:
        return True
    user = account.user_profile.user
    if may_register_company(user):
        return True
    with use_operator():
        return Company.objects.filter(owner=user).exists()
