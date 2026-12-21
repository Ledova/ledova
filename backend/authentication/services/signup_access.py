from django.conf import settings
from rest_framework import serializers

from authentication.models import SignupInvitation
from shared.db import use_operator

NOT_INVITED = "This email address has not been invited. Ask your company to invite you."
COMPANY_NOT_INVITED = "Registering a company here is by invitation only. Ask the operator of this site to invite you."


def require_signup_invitation(email):
    if not settings.SIGNUP_INVITE_ONLY:
        return
    from tokens.services.member_access import has_pending_invitation

    with use_operator():
        invited = SignupInvitation.objects.filter(email=email).exists() or has_pending_invitation(email)
    if not invited:
        raise serializers.ValidationError({"email": [NOT_INVITED]})


def may_register_company(user):
    if not settings.SIGNUP_INVITE_ONLY:
        return True
    with use_operator():
        return SignupInvitation.objects.filter(email=user.email, may_register_company=True).exists()


def forget_signup_invitation(email):
    with use_operator():
        SignupInvitation.objects.filter(email=email).delete()
