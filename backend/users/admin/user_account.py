from django.contrib import admin, messages
from django.contrib.admin.helpers import ACTION_CHECKBOX_NAME
from django.shortcuts import render
from rest_framework.exceptions import APIException, ValidationError

from users.models import UserAccount
from users.models.user_account import AccountStatus
from users.services.closure import (
    closure_summary,
    erase_unconnected_account,
    require_erasable,
    send_closure_notice,
    withdraw_closure_notice,
)


def refusal(error):
    return " ".join(str(item) for item in error.detail) if isinstance(error, ValidationError) else str(error.detail)


@admin.register(UserAccount)
class UserAccountAdmin(admin.ModelAdmin):
    list_display = (
        "email",
        "full_name",
        "account_status",
        "role",
        "closure_notice_sent_at",
        "created_at",
    )
    search_fields = ("account_number", "user_profile__user__email", "user_profile__full_name")
    list_filter = ("account_status", "role", "activation_date", "created_at")
    readonly_fields = ("uuid", "activation_date", "closure_notice_sent_at", "created_at", "updated_at")
    list_select_related = ("user_profile__user",)
    ordering = ("-created_at",)
    actions = ("approve", "email_closure_notice", "withdraw_notice", "erase")

    @admin.display(description="Email", ordering="user_profile__user__email")
    def email(self, obj):
        return obj.user_profile.user.email

    @admin.display(description="Name", ordering="user_profile__full_name")
    def full_name(self, obj):
        return obj.user_profile.full_name

    def has_erase_permission(self, request):
        return request.user.is_superuser

    def only_account(self, request, queryset):
        accounts = list(queryset.select_related("user_profile__user")[:2])
        if len(accounts) == 1:
            return accounts[0]
        self.message_user(request, "Choose one account at a time.", messages.ERROR)
        return None

    @admin.action(description="Approve to register a company", permissions=["change"])
    def approve(self, request, queryset):
        accounts = queryset.exclude(account_status=AccountStatus.ACTIVE)
        for account in accounts:
            account.account_status = AccountStatus.ACTIVE
            account.save(update_fields=["account_status", "updated_at"])
            self.log_change(request, account, "Approved to register a company.")
        self.message_user(request, f"{len(accounts)} account(s) approved.")

    @admin.action(description="Email a closure notice (14 days)", permissions=["change"])
    def email_closure_notice(self, request, queryset):
        account = self.only_account(request, queryset)
        if account is None:
            return
        try:
            send_closure_notice(account)
        except APIException as error:
            self.message_user(request, refusal(error), messages.ERROR)
        else:
            self.log_change(request, account, "Emailed a closure notice.")
            self.message_user(request, f"Closure notice sent to {account.user_profile.user.email}.")

    @admin.action(description="Withdraw a closure notice", permissions=["change"])
    def withdraw_notice(self, request, queryset):
        account = self.only_account(request, queryset)
        if account is None:
            return
        try:
            withdraw_closure_notice(account)
        except APIException as error:
            self.message_user(request, refusal(error), messages.ERROR)
        else:
            self.log_change(request, account, "Withdrew the closure notice.")
            self.message_user(request, "Closure notice withdrawn. Tell the person that their account stays open.")

    @admin.action(description="Erase account and any company it added", permissions=["erase"])
    def erase(self, request, queryset):
        account = self.only_account(request, queryset)
        if account is None:
            return None
        try:
            require_erasable(account)
            if "confirm" in request.POST:
                deleted = erase_unconnected_account(staff=request.user, account_id=account.pk)
                self.log_change(request, account, "Erased the account after its closure notice.")
                self.message_user(request, f"Account erased, with {deleted} company record(s) deleted.")
                return None
        except APIException as error:
            self.message_user(request, refusal(error), messages.ERROR)
            return None
        return render(
            request,
            "admin/users/useraccount/erase.html",
            {
                **self.admin_site.each_context(request),
                **closure_summary(account),
                "opts": self.model._meta,
                "title": "Erase account",
                "account": account,
                "checkbox_name": ACTION_CHECKBOX_NAME,
            },
        )
