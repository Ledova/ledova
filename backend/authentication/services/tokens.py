from datetime import timedelta

from django.contrib.auth import get_user_model
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.settings import api_settings
from rest_framework_simplejwt.token_blacklist.models import (
    BlacklistedToken,
    OutstandingToken,
)
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.utils import (
    aware_utcnow,
    datetime_from_epoch,
    datetime_to_epoch,
)

from shared.db import atomic

User = get_user_model()
SESSION_SECONDS = int(timedelta(days=30).total_seconds())


class TokenService:

    @staticmethod
    def session_start(token):
        started = token.get("session_started_at")
        now = datetime_to_epoch(aware_utcnow())
        issued = token.get("iat")
        expires = token.get("exp")
        if (
            type(started) is not int
            or type(issued) is not int
            or type(expires) is not int
            or not 0 < started <= issued <= now < started + SESSION_SECONDS
            or not started < expires <= started + SESSION_SECONDS
        ):
            raise TokenError("Your session has expired. Sign in again.")
        return started

    @staticmethod
    @atomic()
    def issue(user, *, session_started_at=None):
        refresh = RefreshToken.for_user(user)
        refresh["session_started_at"] = refresh["iat"] if session_started_at is None else session_started_at
        deadline = refresh["session_started_at"] + SESSION_SECONDS
        refresh["exp"] = min(refresh["exp"], deadline)
        TokenService.session_start(refresh)
        access = refresh.access_token
        access["exp"] = min(access["exp"], deadline)
        access["rjti"] = refresh["jti"]
        OutstandingToken.objects.filter(jti=refresh["jti"]).update(
            token=str(refresh), expires_at=datetime_from_epoch(refresh["exp"])
        )
        return str(access), str(refresh)

    @staticmethod
    @atomic()
    def rotate(raw_refresh):
        token = RefreshToken(raw_refresh)
        TokenService.session_start(token)
        user = User.objects.select_for_update().filter(pk=token[api_settings.USER_ID_CLAIM], is_active=True).first()
        if user is None:
            raise TokenError("User is inactive")
        token = RefreshToken(raw_refresh)
        started = TokenService.session_start(token)
        token.blacklist()
        return (user, *TokenService.issue(user, session_started_at=started))

    @staticmethod
    def revoke(raw_refresh):
        try:
            RefreshToken(raw_refresh).blacklist()
        except TokenError:
            pass

    @staticmethod
    def revoke_jti(jti):
        outstanding = OutstandingToken.objects.filter(jti=jti).first()
        if outstanding is not None:
            BlacklistedToken.objects.get_or_create(token=outstanding)

    @staticmethod
    def is_session_live(jti):
        return OutstandingToken.objects.filter(jti=jti, blacklistedtoken__isnull=True).exists()

    @staticmethod
    def revoke_all(user, keep_jti=None):
        outstanding = OutstandingToken.objects.filter(user=user, blacklistedtoken__isnull=True)
        if keep_jti:
            outstanding = outstanding.exclude(jti=keep_jti)
        BlacklistedToken.objects.bulk_create([BlacklistedToken(token=token) for token in outstanding])
