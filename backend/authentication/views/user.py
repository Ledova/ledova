from datetime import datetime

from django.conf import settings
from django.middleware.csrf import get_token
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import ensure_csrf_cookie
from djangorestframework_camel_case.parser import CamelCaseJSONParser
from drf_spectacular.utils import (
    PolymorphicProxySerializer,
    extend_schema,
    inline_serializer,
)
from rest_framework import serializers, status
from rest_framework.decorators import action
from rest_framework.exceptions import UnsupportedMediaType
from rest_framework.permissions import SAFE_METHODS, AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.viewsets import ViewSet
from rest_framework_simplejwt.exceptions import TokenError

from authentication.classes import HybridJWTAuthentication
from authentication.schema import (
    AUTH_TRANSPORT_PARAMETER,
    AuthRefreshErrorSerializer,
    AuthRefreshRequestSerializer,
    AuthSignoutRequestSerializer,
    AuthTokenPairSerializer,
)
from authentication.serializers.user import (
    ChangePasswordSerializer,
    EmailVerificationSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    ResendVerificationSerializer,
    SignupRestartSerializer,
    UserSigninSerializer,
    UserSignupSerializer,
)
from authentication.services.email_codes import EmailCodeService
from authentication.services.email_lookup import find_unique_user
from authentication.services.password_reset import (
    REQUEST_MESSAGE,
    RESET_MESSAGE,
    queue_password_reset,
    reset_password,
)
from authentication.services.sessions import SessionService
from authentication.services.tokens import TokenService
from authentication.throttles import (
    EmailRateThrottle,
    PasswordResetEmailThrottle,
    PasswordResetIPThrottle,
    PasswordResetProofThrottle,
)
from shared.views.principal import SetsThePrincipalOnTheConnection
from users.services import lifecycle

TRANSPORT_HEADER = "X-Auth-Transport"
AUTH_IDENTITY = inline_serializer(
    name="AuthIdentity",
    fields={
        "uuid": serializers.UUIDField(allow_null=True),
        "email": serializers.EmailField(),
        "is_email_verified": serializers.BooleanField(),
    },
)


def bearer_transport(request):
    return request.headers.get(TRANSPORT_HEADER, "").strip().lower() == "bearer"


class TokenCookieMixin:
    def set_token_cookies(self, response, access_token, refresh_token):
        cookie = settings.AUTH_COOKIE
        pairs = (
            (cookie["access"], access_token, settings.SIMPLE_JWT["ACCESS_TOKEN_LIFETIME"]),
            (cookie["refresh"], refresh_token, settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"]),
        )
        for name, value, lifetime in pairs:
            response.set_cookie(
                name,
                value,
                max_age=int(lifetime.total_seconds()),
                httponly=True,
                secure=cookie["secure"],
                domain=cookie["domain"],
                samesite=cookie["samesite"],
                path="/",
            )
        return response

    def clear_token_cookies(self, response):
        cookie = settings.AUTH_COOKIE
        for name in (cookie["access"], cookie["refresh"]):
            response.delete_cookie(name, path="/", domain=cookie["domain"], samesite=cookie["samesite"])
        return response

    def session_response(self, request, data, access_token, refresh_token):
        bearer = bearer_transport(request)
        if bearer:
            data["tokens"] = [{"access_token": access_token, "refresh_token": refresh_token}]
        response = Response(data, status=status.HTTP_200_OK, headers={"Cache-Control": "no-store"})
        if bearer:
            return response
        get_token(request)
        return self.set_token_cookies(response, access_token, refresh_token)

    def presented_refresh_token(self, request):
        body_token = request.data.get("refresh") if hasattr(request.data, "get") else None
        if body_token or bearer_transport(request):
            return body_token
        cookie_token = request.COOKIES.get(settings.AUTH_COOKIE["refresh"])
        if cookie_token and not HybridJWTAuthentication().get_header(request):
            HybridJWTAuthentication.enforce_csrf(request)
        return cookie_token


class AuthViewSet(SetsThePrincipalOnTheConnection, TokenCookieMixin, ViewSet):
    parser_classes = (CamelCaseJSONParser,)
    throttle_scope = "auth"
    email_throttled_actions = ("signin", "signup", "restart_signup", "email_verification", "resend_verification")

    def perform_content_negotiation(self, request, force=False):
        if (
            not force
            and request.method not in SAFE_METHODS
            and request.content_type
            and self.get_content_negotiator().select_parser(request, request.parsers) is None
        ):
            request.authenticators = ()
            raise UnsupportedMediaType(request.content_type)
        return super().perform_content_negotiation(request, force=force)

    def get_throttles(self):
        throttles = super().get_throttles()
        if self.action in self.email_throttled_actions:
            throttles.append(EmailRateThrottle())
        if self.action in {"password_reset_request", "password_reset_confirm"}:
            throttles.append(PasswordResetIPThrottle())
            throttles.append(
                PasswordResetEmailThrottle()
                if self.action == "password_reset_request"
                else PasswordResetProofThrottle()
            )
        return throttles

    def get_permissions(self):
        if self.action in ["change_password", "signout_all", "restart_signup"]:
            return [IsAuthenticated()]
        return [AllowAny()]

    @extend_schema(
        request=UserSignupSerializer,
        responses={201: AUTH_IDENTITY},
    )
    @action(detail=False, methods=["post"], url_path="signup")
    def signup(self, request, format=None):
        serializer = UserSignupSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        email = serializer.validated_data["email"]
        password = serializer.validated_data["password"]
        password_confirmation = serializer.validated_data["password_confirm"]

        user = SessionService.signup(email, password, password_confirmation)
        EmailCodeService.send(user)

        response_serializer = UserSignupSerializer(instance=user)
        return Response(response_serializer.data, status=status.HTTP_201_CREATED)

    @extend_schema(
        request=PasswordResetRequestSerializer,
        responses=inline_serializer(name="PasswordResetRequested", fields={"message": serializers.CharField()}),
    )
    @action(detail=False, methods=["post"], url_path="password-reset/request", authentication_classes=[])
    def password_reset_request(self, request, format=None):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        queue_password_reset(serializer.validated_data["email"])
        return Response({"message": REQUEST_MESSAGE}, headers={"Cache-Control": "no-store"})

    @extend_schema(
        request=PasswordResetConfirmSerializer,
        responses=inline_serializer(name="PasswordResetCompleted", fields={"message": serializers.CharField()}),
    )
    @action(detail=False, methods=["post"], url_path="password-reset/confirm", authentication_classes=[])
    def password_reset_confirm(self, request, format=None):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        reset_password(**serializer.validated_data)
        response = Response({"message": RESET_MESSAGE}, headers={"Cache-Control": "no-store"})
        return self.clear_token_cookies(response)

    @extend_schema(
        request=SignupRestartSerializer,
        responses=AUTH_IDENTITY,
    )
    @action(detail=False, methods=["post"], url_path="restart-signup")
    def restart_signup(self, request, format=None):
        serializer = SignupRestartSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = lifecycle.restart_signup(
            request.user, serializer.validated_data["email"], serializer.validated_data["current_password"]
        )
        EmailCodeService.send(user)
        response = Response(SignupRestartSerializer(instance=user).data, status=status.HTTP_200_OK)
        return self.clear_token_cookies(response)

    @extend_schema(
        request=UserSigninSerializer,
        parameters=[AUTH_TRANSPORT_PARAMETER],
        responses=inline_serializer(
            name="AuthSession",
            fields={
                "uuid": serializers.UUIDField(allow_null=True),
                "email": serializers.EmailField(),
                "is_email_verified": serializers.BooleanField(),
                "tokens": serializers.ListField(
                    child=AuthTokenPairSerializer(),
                    required=False,
                ),
            },
        ),
    )
    @action(detail=False, methods=["post"], url_path="signin")
    def signin(self, request, format=None):
        serializer = UserSigninSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        email = serializer.validated_data["email"]
        password = serializer.validated_data["password"]

        user, access_token, refresh_token = SessionService.login(email, password)
        return self.session_response(request, UserSigninSerializer(instance=user).data, access_token, refresh_token)

    @extend_schema(
        request=AuthSignoutRequestSerializer,
        parameters=[AUTH_TRANSPORT_PARAMETER],
        description=(
            "Clears authentication cookies. Server-side session revocation requires a live access token. "
            "Anonymous requests still clear cookies but do not revoke refresh sessions."
        ),
        responses=inline_serializer(
            name="AuthSignedOut",
            fields={"message": serializers.CharField()},
        ),
    )
    @action(detail=False, methods=["post"], url_path="signout")
    def signout(self, request, format=None):
        if request.user.is_authenticated:
            refresh_jti = request.auth.get("rjti") if request.auth else None
            SessionService.logout(refresh_jti)

        response = Response({"message": "Successfully signed out."}, status=status.HTTP_200_OK)
        return self.clear_token_cookies(response)

    @extend_schema(
        request=None,
        responses=inline_serializer(
            name="AuthSignedOutEverywhere",
            fields={"message": serializers.CharField()},
        ),
    )
    @action(detail=False, methods=["post"], url_path="signout-all")
    def signout_all(self, request, format=None):
        SessionService.logout_all(request.user.pk)

        response = Response({"message": "Successfully signed out."}, status=status.HTTP_200_OK)
        return self.clear_token_cookies(response)

    @extend_schema(
        request=AuthRefreshRequestSerializer,
        parameters=[AUTH_TRANSPORT_PARAMETER],
        responses={
            200: PolymorphicProxySerializer(
                component_name="AuthRefreshResponse",
                serializers=[
                    inline_serializer(
                        name="AuthTokensRefreshed",
                        fields={"access": serializers.CharField(), "refresh": serializers.CharField()},
                    ),
                    inline_serializer(name="AuthCookieRefreshed", fields={"message": serializers.CharField()}),
                ],
                resource_type_field_name=None,
            ),
            400: AuthRefreshErrorSerializer,
            401: AuthRefreshErrorSerializer,
        },
    )
    @action(detail=False, methods=["post"], url_path="token/refresh")
    def token_refresh(self, request, format=None):
        refresh_token = self.presented_refresh_token(request)
        if not refresh_token:
            return Response({"error": "Refresh token not found."}, status=status.HTTP_400_BAD_REQUEST)

        bearer = bearer_transport(request)
        try:
            _, access_token, refresh_token = TokenService.rotate(refresh_token)
        except TokenError:
            resp = Response({"error": "Invalid refresh token."}, status=status.HTTP_401_UNAUTHORIZED)
            return resp if bearer else self.clear_token_cookies(resp)

        if bearer:
            return Response(
                {"access": access_token, "refresh": refresh_token},
                status=status.HTTP_200_OK,
                headers={"Cache-Control": "no-store"},
            )
        response = Response(
            {"message": "Session refreshed."}, status=status.HTTP_200_OK, headers={"Cache-Control": "no-store"}
        )
        return self.set_token_cookies(response, access_token, refresh_token)

    @extend_schema(
        request=EmailVerificationSerializer,
        parameters=[AUTH_TRANSPORT_PARAMETER],
        responses=inline_serializer(
            name="AuthEmailVerified",
            fields={
                "uuid": serializers.UUIDField(allow_null=True),
                "email": serializers.EmailField(),
                "is_email_verified": serializers.BooleanField(),
                "tokens": serializers.ListField(
                    child=AuthTokenPairSerializer(),
                    required=False,
                ),
            },
        ),
    )
    @action(detail=False, methods=["post"], url_path="email-verification")
    def email_verification(self, request, format=None):
        serializer = EmailVerificationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        token = serializer.validated_data["token"]
        email = serializer.validated_data["email"]

        user, access_token, refresh_token = SessionService.verify_email(
            email, token, serializer.validated_data["password"]
        )
        return self.session_response(
            request, EmailVerificationSerializer(instance=user).data, access_token, refresh_token
        )

    @extend_schema(
        request=ResendVerificationSerializer,
        description="Email is optional for authenticated requests. Anonymous requests must include email.",
        responses=inline_serializer(
            name="AuthVerificationResent",
            fields={"message": serializers.CharField()},
        ),
    )
    @action(detail=False, methods=["post"], url_path="resend-verification")
    def resend_verification(self, request, format=None):
        serializer = ResendVerificationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        email = serializer.validated_data.get("email")
        if email:
            user = find_unique_user(email)
        elif request.user.is_authenticated:
            user = request.user
        else:
            return Response({"email": ["This field is required."]}, status=status.HTTP_400_BAD_REQUEST)

        if user is not None and not user.is_email_verified:
            EmailCodeService.send(user)

        return Response(
            {"message": "A verification code has been sent if the address needs verification."},
            status=status.HTTP_200_OK,
        )

    @extend_schema(
        responses=inline_serializer(
            name="AuthSessionValidity",
            fields={"valid": serializers.BooleanField(), "expiresAt": serializers.DateTimeField(required=False)},
        ),
    )
    @action(detail=False, methods=["get"], url_path="auth/verify")
    @method_decorator(ensure_csrf_cookie)
    def verify(self, request, format=None):
        if request.user.is_authenticated and request.auth:
            return Response(
                {
                    "valid": True,
                    "expiresAt": datetime.fromtimestamp(request.auth["exp"]).isoformat(),
                }
            )
        return Response({"valid": False}, status=status.HTTP_200_OK)

    @extend_schema(
        request=ChangePasswordSerializer,
        responses=inline_serializer(
            name="AuthPasswordChanged",
            fields={"message": serializers.CharField()},
        ),
    )
    @action(detail=False, methods=["post"], url_path="change-password")
    def change_password(self, request, format=None):
        serializer = ChangePasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        SessionService.change_password(
            user_id=request.user.pk,
            session_jti=request.auth.get("rjti") if request.auth else None,
            current_password=serializer.validated_data["current_password"],
            new_password=serializer.validated_data["new_password"],
        )

        return Response({"message": "Password changed successfully."}, status=status.HTTP_200_OK)
