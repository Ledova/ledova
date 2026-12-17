import uuid

import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="UserProfile",
            fields=[
                (
                    "uuid",
                    models.UUIDField(
                        default=uuid.uuid4,
                        editable=False,
                        help_text="Unique identifier (primary key)",
                        primary_key=True,
                        serialize=False,
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("full_name", models.CharField(blank=True, max_length=100, null=True)),
                ("residential_address", models.TextField(blank=True, null=True)),
                ("terms_and_conditions", models.BooleanField(default=False)),
                ("is_signup_completed", models.BooleanField(default=False)),
                (
                    "user",
                    models.OneToOneField(on_delete=django.db.models.deletion.CASCADE, to=settings.AUTH_USER_MODEL),
                ),
            ],
            options={
                "ordering": ["-created_at"],
            },
        ),
        migrations.CreateModel(
            name="UserPreferences",
            fields=[
                (
                    "uuid",
                    models.UUIDField(
                        default=uuid.uuid4,
                        editable=False,
                        help_text="Unique identifier (primary key)",
                        primary_key=True,
                        serialize=False,
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                (
                    "user_profile",
                    models.OneToOneField(
                        on_delete=django.db.models.deletion.CASCADE, related_name="preferences", to="users.userprofile"
                    ),
                ),
            ],
            options={
                "verbose_name_plural": "User Preferences",
            },
        ),
        migrations.CreateModel(
            name="UserAccount",
            fields=[
                (
                    "uuid",
                    models.UUIDField(
                        default=uuid.uuid4,
                        editable=False,
                        help_text="Unique identifier (primary key)",
                        primary_key=True,
                        serialize=False,
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("account_number", models.CharField(default="individual", max_length=20)),
                (
                    "account_type",
                    models.CharField(choices=[("individual", "Individual")], default="individual", max_length=20),
                ),
                (
                    "account_status",
                    models.CharField(
                        choices=[
                            ("pending", "Pending"),
                            ("active", "Active"),
                            ("rejected", "Rejected"),
                            ("suspended", "Suspended"),
                            ("terminated", "Terminated"),
                        ],
                        default="pending",
                        max_length=20,
                    ),
                ),
                (
                    "role",
                    models.CharField(
                        choices=[("investor", "Investor"), ("company", "Company"), ("both", "Both")],
                        default="investor",
                        max_length=10,
                    ),
                ),
                ("activation_date", models.DateTimeField(blank=True, null=True)),
                ("rejection_reason", models.CharField(blank=True, max_length=100)),
                (
                    "user_profile",
                    models.OneToOneField(
                        on_delete=django.db.models.deletion.CASCADE, related_name="user_account", to="users.userprofile"
                    ),
                ),
            ],
            options={
                "verbose_name": "User Account",
                "verbose_name_plural": "User Accounts",
                "db_table": "customer_accounts_account",
            },
        ),
        migrations.CreateModel(
            name="FinancialProfile",
            fields=[
                (
                    "uuid",
                    models.UUIDField(
                        default=uuid.uuid4,
                        editable=False,
                        help_text="Unique identifier (primary key)",
                        primary_key=True,
                        serialize=False,
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                (
                    "occupation",
                    models.CharField(
                        blank=True,
                        help_text="Customer's occupation for AML/CTF risk profiling",
                        max_length=200,
                        null=True,
                    ),
                ),
                (
                    "source_of_funds",
                    models.JSONField(
                        blank=True,
                        default=list,
                        help_text="Primary source of funds: employment_income, savings, investment_income, sale_of_assets, inheritance, gift, other",
                        null=True,
                    ),
                ),
                (
                    "source_of_funds_other_text",
                    models.CharField(
                        blank=True,
                        help_text="Specification when 'other' is selected as source of funds",
                        max_length=200,
                        null=True,
                    ),
                ),
                (
                    "intended_use",
                    models.CharField(
                        blank=True,
                        choices=[
                            ("long_term_investment", "Long-term investment"),
                            ("trading_crypto", "Trading crypto currencies"),
                            ("savings", "Savings"),
                            ("other", "Other"),
                        ],
                        help_text="Customer's intended use of the platform",
                        max_length=50,
                        null=True,
                    ),
                ),
                (
                    "intended_use_other_text",
                    models.CharField(
                        blank=True,
                        help_text="Specification when 'other' is selected as intended use",
                        max_length=200,
                        null=True,
                    ),
                ),
                (
                    "user_profile",
                    models.OneToOneField(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="financial_profile",
                        to="users.userprofile",
                    ),
                ),
            ],
            options={
                "verbose_name_plural": "Financial Profiles",
            },
        ),
        migrations.CreateModel(
            name="DeviceToken",
            fields=[
                (
                    "uuid",
                    models.UUIDField(
                        default=uuid.uuid4,
                        editable=False,
                        help_text="Unique identifier (primary key)",
                        primary_key=True,
                        serialize=False,
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                (
                    "push_token",
                    models.CharField(
                        help_text="Expo push token (e.g., ExponentPushToken[xxx])", max_length=255, unique=True
                    ),
                ),
                (
                    "device_type",
                    models.CharField(
                        choices=[("ios", "iOS"), ("android", "Android")],
                        help_text="Device platform (iOS or Android)",
                        max_length=10,
                    ),
                ),
                (
                    "is_active",
                    models.BooleanField(
                        default=True, help_text="Whether this token is active and can receive notifications"
                    ),
                ),
                (
                    "last_used_at",
                    models.DateTimeField(
                        auto_now=True, help_text="Last time this token was used to send a notification"
                    ),
                ),
                (
                    "user",
                    models.ForeignKey(
                        help_text="User who owns this device",
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="device_tokens",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={
                "verbose_name": "Device Token",
                "verbose_name_plural": "Device Tokens",
                "db_table": "users_device_token",
                "ordering": ["-created_at"],
                "indexes": [
                    models.Index(fields=["user", "is_active"], name="users_devic_user_id_aed98d_idx"),
                    models.Index(fields=["push_token"], name="users_devic_push_to_8d60f9_idx"),
                ],
            },
        ),
        migrations.CreateModel(
            name="Notification",
            fields=[
                (
                    "uuid",
                    models.UUIDField(
                        default=uuid.uuid4,
                        editable=False,
                        help_text="Unique identifier (primary key)",
                        primary_key=True,
                        serialize=False,
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("title", models.CharField(help_text="Notification title", max_length=255)),
                ("body", models.TextField(help_text="Notification body text")),
                (
                    "notification_type",
                    models.CharField(
                        choices=[("transaction", "Transaction"), ("general", "General"), ("system", "System")],
                        default="general",
                        help_text="Category of the notification",
                        max_length=20,
                    ),
                ),
                (
                    "data",
                    models.JSONField(
                        blank=True, default=dict, help_text="Additional structured data for the notification"
                    ),
                ),
                ("is_read", models.BooleanField(default=False, help_text="Whether the notification has been read")),
                ("read_at", models.DateTimeField(blank=True, help_text="When the notification was read", null=True)),
                (
                    "is_archived",
                    models.BooleanField(default=False, help_text="Whether the notification has been archived"),
                ),
                (
                    "user",
                    models.ForeignKey(
                        help_text="The user this notification belongs to",
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="notifications",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={
                "verbose_name": "Notification",
                "verbose_name_plural": "Notifications",
                "db_table": "notifications",
                "ordering": ["-created_at"],
                "indexes": [
                    models.Index(fields=["user", "-created_at"], name="idx_notification_user_created"),
                    models.Index(fields=["user", "is_read"], name="idx_notification_user_read"),
                ],
            },
        ),
    ]
