from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from unittest.mock import patch

from django.conf import settings
from django.core.cache import cache
from rest_framework.test import APIClient, APITransactionTestCase
from rest_framework_simplejwt.token_blacklist.models import OutstandingToken
from rest_framework_simplejwt.tokens import AccessToken, RefreshToken

from shared.db import use_operator
from shared.tests.core_fixtures import PASSWORD, person


@contextmanager
def at_time(moment):
    class Clock(datetime):
        @classmethod
        def now(cls, tz=None):
            return moment.astimezone(tz) if tz else moment.replace(tzinfo=None)

    with (
        patch("rest_framework_simplejwt.tokens.aware_utcnow", return_value=moment),
        patch("authentication.services.tokens.aware_utcnow", return_value=moment),
        patch("jwt.api_jwt.datetime", Clock),
    ):
        yield


class SessionLifetimeTest(APITransactionTestCase):
    def setUp(self):
        super().setUp()
        cache.clear()
        self.addCleanup(cache.clear)
        self.user, _ = person("session-lifetime")

    def sign_in(self):
        response = APIClient().post(
            "/api/signin/",
            {"email": self.user.email, "password": PASSWORD},
            format="json",
            HTTP_X_AUTH_TRANSPORT="bearer",
        )
        self.assertEqual(response.status_code, 200, response.content)
        return response.json()["tokens"][0]

    def verified(self, access, cookie=False):
        client = APIClient()
        if cookie:
            client.cookies[settings.AUTH_COOKIE["access"]] = access
        else:
            client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        response = client.get("/api/auth/verify/")
        self.assertEqual(response.status_code, 200, response.content)
        return response.json()["valid"]

    def rotate(self, refresh):
        response = APIClient().post(
            "/api/token/refresh/", {"refresh": refresh}, format="json", HTTP_X_AUTH_TRANSPORT="bearer"
        )
        self.assertEqual(response.status_code, 200, response.content)
        return response.json()

    def test_rotation_keeps_the_original_deadline_and_older_tokens_require_signin(self):
        started = datetime.now(timezone.utc).replace(microsecond=0)
        start_epoch = int(started.timestamp())
        deadline = started + timedelta(days=30)
        deadline_epoch = int(deadline.timestamp())
        with at_time(started):
            signed_in = self.sign_in()
            initial = RefreshToken(signed_in["refreshToken"])
            self.assertEqual(initial["session_started_at"], start_epoch)
            self.assertEqual(initial["exp"], int((started + timedelta(days=7)).timestamp()))
            self.assertTrue(self.verified(signed_in["accessToken"]))
            with use_operator():
                legacy = RefreshToken.for_user(self.user)
            legacy_access = legacy.access_token
            legacy_access["rjti"] = legacy["jti"]
            self.assertFalse(self.verified(str(legacy_access)))
            self.assertFalse(self.verified(str(legacy_access), cookie=True))
            refused = APIClient().post(
                "/api/token/refresh/", {"refresh": str(legacy)}, format="json", HTTP_X_AUTH_TRANSPORT="bearer"
            )
            self.assertEqual(refused.status_code, 401, refused.content)

        def continued(raw, moment):
            with at_time(moment):
                pair = self.rotate(raw)
                refresh = RefreshToken(pair["refresh"])
                access = AccessToken(pair["access"])
                self.assertEqual(refresh["session_started_at"], start_epoch)
                self.assertEqual(access["session_started_at"], start_epoch)
                self.assertEqual(refresh["exp"], min(int((moment + timedelta(days=7)).timestamp()), deadline_epoch))
                self.assertLessEqual(access["exp"], deadline_epoch)
                with use_operator():
                    outstanding = OutstandingToken.objects.get(jti=refresh["jti"])
                self.assertEqual(outstanding.token, pair["refresh"])
                self.assertEqual(int(outstanding.expires_at.timestamp()), refresh["exp"])
                self.assertTrue(self.verified(pair["access"]))
                return pair

        current = continued(signed_in["refreshToken"], started + timedelta(days=6))
        current = continued(current["refresh"], started + timedelta(days=12))
        current = continued(current["refresh"], started + timedelta(days=18))
        current = continued(current["refresh"], started + timedelta(days=24))
        current = continued(current["refresh"], deadline - timedelta(seconds=60))
        with at_time(deadline - timedelta(seconds=60)):
            self.assertTrue(self.verified(current["access"], cookie=True))
            self.assertEqual(AccessToken(current["access"])["exp"], deadline_epoch)
            overlong_access = AccessToken(current["access"])
            overlong_access["exp"] = deadline_epoch + 86400
            overlong_refresh = RefreshToken(current["refresh"])
            overlong_refresh["exp"] = deadline_epoch + 86400
        with at_time(deadline):
            self.assertFalse(self.verified(current["access"]))
            self.assertFalse(self.verified(current["access"], cookie=True))
            self.assertFalse(self.verified(str(overlong_access)))
            refused = APIClient().post(
                "/api/token/refresh/",
                {"refresh": str(overlong_refresh)},
                format="json",
                HTTP_X_AUTH_TRANSPORT="bearer",
            )
            self.assertEqual(refused.status_code, 401, refused.content)
            browser = APIClient()
            browser.cookies[settings.AUTH_COOKIE["refresh"]] = current["refresh"]
            expired = browser.post("/api/token/refresh/", {}, format="json")
            self.assertEqual(expired.status_code, 401, expired.content)
            self.assertEqual(expired.cookies[settings.AUTH_COOKIE["access"]].value, "")
            self.assertEqual(expired.cookies[settings.AUTH_COOKIE["refresh"]].value, "")
            fresh = self.sign_in()
            self.assertEqual(RefreshToken(fresh["refreshToken"])["session_started_at"], deadline_epoch)
            self.assertTrue(self.verified(fresh["accessToken"]))
