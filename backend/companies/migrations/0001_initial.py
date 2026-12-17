import uuid

import django.db.models.deletion
from django.conf import settings
from django.db import migrations, models

import companies.models.authority_request
import companies.validators
import shared.storage


class Migration(migrations.Migration):

    initial = True

    dependencies = [
        ("users", "0001_initial"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="Company",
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
                ("name", models.CharField(max_length=255)),
                ("trading_name", models.CharField(blank=True, max_length=255)),
                (
                    "company_type",
                    models.CharField(
                        choices=[
                            ("pty", "Proprietary Limited (Pty Ltd)"),
                            ("public", "Public Company (Ltd)"),
                            ("unlisted", "Unlisted Public Company"),
                        ],
                        default="pty",
                        max_length=20,
                    ),
                ),
                ("acn", models.CharField(max_length=11, validators=[companies.validators.validate_acn])),
                ("abn", models.CharField(blank=True, max_length=14, validators=[companies.validators.validate_abn])),
                (
                    "status",
                    models.CharField(
                        choices=[
                            ("draft", "Draft"),
                            ("active", "Active"),
                            ("warning", "Compliance Warning"),
                            ("suspended", "Suspended"),
                            ("delisted", "Delisted"),
                        ],
                        default="draft",
                        max_length=20,
                    ),
                ),
                ("lifecycle_revision", models.PositiveBigIntegerField(default=0, editable=False)),
                ("declarant_name", models.CharField(blank=True, max_length=255)),
                ("board_resolution_reference", models.CharField(blank=True, max_length=255)),
                ("officeholder_attested_at", models.DateTimeField(blank=True, editable=False, null=True)),
                ("officeholder_attestation", models.JSONField(blank=True, default=dict, editable=False)),
                ("phone", models.CharField(blank=True, max_length=20)),
                ("address_line_1", models.CharField(blank=True, max_length=255)),
                ("address_line_2", models.CharField(blank=True, max_length=255)),
                ("city", models.CharField(blank=True, max_length=100)),
                ("state", models.CharField(blank=True, max_length=50)),
                ("postcode", models.CharField(blank=True, max_length=10)),
                ("country", models.CharField(blank=True, default="Australia", max_length=50)),
                ("warning_issued_at", models.DateTimeField(blank=True, null=True)),
                ("warning_reason", models.TextField(blank=True)),
                ("suspended_at", models.DateTimeField(blank=True, null=True)),
                ("suspension_reason", models.TextField(blank=True)),
                ("delisted_at", models.DateTimeField(blank=True, null=True)),
                ("delisting_reason", models.TextField(blank=True)),
                ("activated_at", models.DateTimeField(blank=True, null=True)),
                ("description", models.TextField(blank=True)),
                ("industry", models.CharField(blank=True, max_length=100)),
                ("founded_year", models.PositiveIntegerField(blank=True, null=True)),
                ("share_ownership_with_members", models.BooleanField(default=False)),
                ("ownership_sharing_changed_at", models.DateTimeField(editable=False, null=True)),
                (
                    "officeholder_attested_by",
                    models.ForeignKey(
                        blank=True,
                        editable=False,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="+",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
                (
                    "owner",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="owned_companies",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
                (
                    "ownership_sharing_changed_by",
                    models.ForeignKey(
                        editable=False,
                        null=True,
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="+",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={
                "verbose_name": "Company",
                "verbose_name_plural": "Companies",
                "ordering": ["-created_at"],
            },
        ),
        migrations.CreateModel(
            name="CompanyPack",
            fields=[],
            options={
                "verbose_name": "company pack",
                "verbose_name_plural": "company packs",
                "proxy": True,
                "indexes": [],
                "constraints": [],
            },
            bases=("companies.company",),
        ),
        migrations.CreateModel(
            name="CompanyAppointment",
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
                ("capabilities", models.JSONField(editable=False)),
                ("delegatable_capabilities", models.JSONField(editable=False)),
                ("expires_at", models.DateTimeField(editable=False, null=True)),
                ("declaration_version", models.CharField(editable=False, max_length=10, null=True)),
                ("declaration_text", models.TextField(editable=False, null=True)),
                (
                    "appointee",
                    models.ForeignKey(
                        editable=False,
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="company_appointments",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
                (
                    "appointee_profile",
                    models.ForeignKey(
                        editable=False,
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="+",
                        to="users.userprofile",
                    ),
                ),
                (
                    "company",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT, related_name="appointments", to="companies.company"
                    ),
                ),
            ],
        ),
        migrations.CreateModel(
            name="CompanyActivation",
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
                ("idempotency_key", models.UUIDField(editable=False)),
                ("lifecycle_revision", models.PositiveBigIntegerField(editable=False)),
                ("person_identity", models.JSONField(editable=False)),
                ("declaration_version", models.CharField(editable=False, max_length=10)),
                ("declaration_text", models.TextField(editable=False)),
                ("activated_at", models.DateTimeField(editable=False)),
                (
                    "activated_by",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT, related_name="+", to=settings.AUTH_USER_MODEL
                    ),
                ),
                (
                    "company",
                    models.OneToOneField(
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="activation_receipt",
                        to="companies.company",
                    ),
                ),
                (
                    "appointment",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT, related_name="+", to="companies.companyappointment"
                    ),
                ),
            ],
        ),
        migrations.CreateModel(
            name="CompanyAppointmentRevocation",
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
                    "appointment",
                    models.OneToOneField(
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="revocation",
                        to="companies.companyappointment",
                    ),
                ),
                (
                    "revoked_by",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT, related_name="+", to=settings.AUTH_USER_MODEL
                    ),
                ),
            ],
            options={
                "abstract": False,
            },
        ),
        migrations.CreateModel(
            name="CompanyAuthorityRequest",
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
                ("idempotency_key", models.UUIDField()),
                ("purpose", models.CharField(default="bootstrap", editable=False, max_length=16)),
                ("company_identity_raw", models.JSONField(editable=False)),
                ("company_identity", models.JSONField(editable=False)),
                ("person_identity_raw", models.JSONField(editable=False)),
                ("person_identity", models.JSONField(editable=False)),
                ("requested_capabilities", models.JSONField(editable=False)),
                ("delegatable_capabilities", models.JSONField(editable=False)),
                ("requested_expires_at", models.DateTimeField(editable=False, null=True)),
                (
                    "file",
                    models.FileField(
                        blank=True,
                        default="",
                        max_length=255,
                        storage=shared.storage.private_storage,
                        upload_to=companies.models.authority_request.authority_evidence_path,
                    ),
                ),
                ("original_filename", models.CharField(blank=True, default="", editable=False, max_length=255)),
                ("file_size", models.PositiveIntegerField(default=0, editable=False)),
                ("mime_type", models.CharField(blank=True, default="", editable=False, max_length=100)),
                ("file_sha256", models.CharField(blank=True, default="", editable=False, max_length=64)),
                ("request_digest", models.CharField(editable=False, max_length=64)),
                (
                    "company",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="authority_requests",
                        to="companies.company",
                    ),
                ),
                (
                    "requester",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT, related_name="+", to=settings.AUTH_USER_MODEL
                    ),
                ),
                (
                    "requester_profile",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT, related_name="+", to="users.userprofile"
                    ),
                ),
            ],
            options={
                "ordering": ["-created_at", "-uuid"],
            },
        ),
        migrations.AddField(
            model_name="companyappointment",
            name="request",
            field=models.OneToOneField(
                null=True,
                on_delete=django.db.models.deletion.PROTECT,
                related_name="appointment",
                to="companies.companyauthorityrequest",
            ),
        ),
        migrations.CreateModel(
            name="CompanyAuthorityRequestWithdrawal",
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
                    "request",
                    models.OneToOneField(
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="withdrawal",
                        to="companies.companyauthorityrequest",
                    ),
                ),
                (
                    "withdrawn_by",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT, related_name="+", to=settings.AUTH_USER_MODEL
                    ),
                ),
            ],
            options={
                "abstract": False,
            },
        ),
        migrations.CreateModel(
            name="CompanyDisposal",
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
                ("company_id", models.UUIDField()),
                (
                    "scope",
                    models.CharField(
                        choices=[
                            ("company", "Company"),
                            ("share_class", "Share class"),
                            ("proposal", "Pending proposal"),
                            ("invitation", "Pending invitation"),
                            ("document", "Shareholder document"),
                            ("person", "Person"),
                            ("entry", "Register entry"),
                        ],
                        default="company",
                        max_length=20,
                    ),
                ),
                ("actor_id", models.BigIntegerField()),
                ("appointment_id", models.UUIDField(null=True)),
                ("manifest", models.JSONField()),
                ("transaction_id", models.BigIntegerField(null=True)),
                ("database_disposed_at", models.DateTimeField(null=True)),
            ],
            options={
                "constraints": [
                    models.CheckConstraint(
                        condition=models.Q(
                            (
                                "scope__in",
                                ["company", "share_class", "proposal", "invitation", "document", "person", "entry"],
                            )
                        ),
                        name="company_disposal_scope_known",
                    )
                ],
            },
        ),
        migrations.CreateModel(
            name="CompanyLegacyOwnerSource",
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
                ("provenance", models.CharField(editable=False, max_length=64)),
                (
                    "company",
                    models.OneToOneField(
                        editable=False,
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="legacy_owner_source",
                        to="companies.company",
                    ),
                ),
                (
                    "owner",
                    models.ForeignKey(
                        editable=False,
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="+",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
                (
                    "owner_profile",
                    models.ForeignKey(
                        editable=False,
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="+",
                        to="users.userprofile",
                    ),
                ),
            ],
            options={
                "abstract": False,
            },
        ),
        migrations.AddField(
            model_name="companyappointment",
            name="legacy_owner",
            field=models.OneToOneField(
                editable=False,
                null=True,
                on_delete=django.db.models.deletion.PROTECT,
                related_name="appointment",
                to="companies.companylegacyownersource",
            ),
        ),
        migrations.CreateModel(
            name="CompanySignupTermsAcceptance",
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
                ("declaration_version", models.CharField(editable=False, max_length=10)),
                ("declaration_text", models.TextField(editable=False)),
                (
                    "accepted_by",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT, related_name="+", to=settings.AUTH_USER_MODEL
                    ),
                ),
                (
                    "accepted_profile",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT, related_name="+", to="users.userprofile"
                    ),
                ),
                (
                    "appointment",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT, related_name="+", to="companies.companyappointment"
                    ),
                ),
                (
                    "company",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT, related_name="+", to="companies.company"
                    ),
                ),
            ],
        ),
        migrations.CreateModel(
            name="CompanyTeamInvitation",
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
                ("company_name", models.CharField(editable=False, max_length=255)),
                ("idempotency_key", models.UUIDField()),
                ("capabilities", models.JSONField(editable=False)),
                ("delegatable_capabilities", models.JSONField(editable=False)),
                ("acceptance_deadline", models.DateTimeField(editable=False)),
                ("appointment_expires_at", models.DateTimeField(editable=False, null=True)),
                ("code_sha256", models.CharField(editable=False, max_length=64, unique=True)),
                (
                    "company",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT,
                        related_name="team_invitations",
                        to="companies.company",
                    ),
                ),
                (
                    "inviter",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT, related_name="+", to=settings.AUTH_USER_MODEL
                    ),
                ),
                (
                    "inviter_appointment",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.PROTECT, related_name="+", to="companies.companyappointment"
                    ),
                ),
            ],
            options={
                "ordering": ["-created_at", "-uuid"],
            },
        ),
        migrations.AddField(
            model_name="companyappointment",
            name="invitation",
            field=models.OneToOneField(
                null=True,
                on_delete=django.db.models.deletion.PROTECT,
                related_name="appointment",
                to="companies.companyteaminvitation",
            ),
        ),
        migrations.AddConstraint(
            model_name="company",
            constraint=models.UniqueConstraint(
                condition=models.Q(("status", "draft"), _negated=True),
                fields=("acn",),
                name="companies_registered_acn_unique",
            ),
        ),
        migrations.AddConstraint(
            model_name="companyactivation",
            constraint=models.UniqueConstraint(
                fields=("activated_by", "idempotency_key"), name="companies_one_activation_per_key"
            ),
        ),
        migrations.AddConstraint(
            model_name="companyauthorityrequest",
            constraint=models.UniqueConstraint(
                fields=("requester", "idempotency_key"), name="company_authority_request_key"
            ),
        ),
        migrations.AddConstraint(
            model_name="companysignuptermsacceptance",
            constraint=models.UniqueConstraint(
                fields=("appointment", "declaration_version"), name="company_signup_terms_appointment_version"
            ),
        ),
        migrations.AddConstraint(
            model_name="companyteaminvitation",
            constraint=models.UniqueConstraint(
                fields=("inviter", "idempotency_key"), name="companies_team_invitation_key"
            ),
        ),
        migrations.AddConstraint(
            model_name="companyappointment",
            constraint=models.UniqueConstraint(
                condition=models.Q(("request__isnull", False), ("legacy_owner__isnull", False), _connector="OR"),
                fields=("company",),
                name="companies_one_initial_appointment_per_company",
            ),
        ),
        migrations.AddConstraint(
            model_name="companyappointment",
            constraint=models.CheckConstraint(
                condition=models.Q(
                    models.Q(
                        ("declaration_text__isnull", False),
                        ("declaration_version__isnull", False),
                        ("invitation__isnull", True),
                        ("legacy_owner__isnull", True),
                        ("request__isnull", False),
                    ),
                    models.Q(
                        ("declaration_text__isnull", False),
                        ("declaration_version__isnull", False),
                        ("invitation__isnull", False),
                        ("legacy_owner__isnull", True),
                        ("request__isnull", True),
                    ),
                    models.Q(
                        ("declaration_text__isnull", True),
                        ("declaration_version__isnull", True),
                        ("invitation__isnull", True),
                        ("legacy_owner__isnull", False),
                        ("request__isnull", True),
                    ),
                    _connector="OR",
                ),
                name="companies_appointment_exact_source",
            ),
        ),
    ]
