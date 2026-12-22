from django.apps import apps
from django.conf import settings

from shared.db import use_operator
from users.models import UserAccount
from users.models.user_account import AccountStatus

NOT_APPROVED = "The operator of this site must approve your account before you can register a company."


def account_approved(user):
    if not settings.COMPANY_APPROVAL_REQUIRED:
        return True
    with use_operator():
        return UserAccount.objects.filter(user_profile__user=user, account_status=AccountStatus.ACTIVE).exists()


def may_represent_company(user):
    if account_approved(user):
        return True
    with use_operator():
        return apps.get_model("companies.Company").objects.filter(owner=user).exists()
