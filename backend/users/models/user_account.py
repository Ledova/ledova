from django.db import models
from django.utils import timezone

from shared.models import BaseModel
from users.models.user_profile import UserProfile
from users.querysets.user_account import UserAccountQuerySet


class UserAccountType(models.TextChoices):
    INDIVIDUAL = "individual", "Individual"


class AccountStatus(models.TextChoices):
    PENDING = "pending", "Pending"
    ACTIVE = "active", "Active"
    REJECTED = "rejected", "Rejected"
    SUSPENDED = "suspended", "Suspended"
    TERMINATED = "terminated", "Terminated"


class AccountRole(models.TextChoices):
    INVESTOR = "investor", "Investor"
    COMPANY = "company", "Company"
    BOTH = "both", "Both"


class UserAccount(BaseModel):
    user_profile = models.OneToOneField(UserProfile, on_delete=models.CASCADE, related_name="user_account")
    account_number = models.CharField(max_length=20, default=UserAccountType.INDIVIDUAL)
    account_type = models.CharField(max_length=20, choices=UserAccountType.choices, default=UserAccountType.INDIVIDUAL)
    account_status = models.CharField(max_length=20, choices=AccountStatus.choices, default=AccountStatus.PENDING)
    role = models.CharField(max_length=10, choices=AccountRole.choices, default=AccountRole.INVESTOR)
    activation_date = models.DateTimeField(blank=True, null=True)
    closure_notice_sent_at = models.DateTimeField(blank=True, null=True, editable=False)
    rejection_reason = models.CharField(max_length=100, blank=True)

    objects = UserAccountQuerySet.as_manager()

    class Meta:
        db_table = "customer_accounts_account"
        verbose_name = "User Account"
        verbose_name_plural = "User Accounts"

    def __str__(self):
        return f"User Account {self.account_number}"

    def save(self, *args, **kwargs):
        if self.account_status == AccountStatus.ACTIVE and self.activation_date is None:
            self.activation_date = self._recorded_activation_date() or timezone.now()
            if kwargs.get("update_fields") is not None:
                kwargs["update_fields"] = {*kwargs["update_fields"], "activation_date"}
        if self.account_status == AccountStatus.ACTIVE and self.closure_notice_sent_at is not None:
            self.closure_notice_sent_at = None
            if kwargs.get("update_fields") is not None:
                kwargs["update_fields"] = {*kwargs["update_fields"], "closure_notice_sent_at"}
        super().save(*args, **kwargs)

    def _recorded_activation_date(self):
        if self._state.adding:
            return None
        return type(self).objects.filter(pk=self.pk).values_list("activation_date", flat=True).first()
