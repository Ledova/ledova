import uuid

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("authentication", "0002_terms_guards"),
    ]

    operations = [
        migrations.CreateModel(
            name="SignupInvitation",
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
                ("email", models.CharField(max_length=254, unique=True)),
                (
                    "may_register_company",
                    models.BooleanField(default=False, help_text="Also lets this person register a new company here."),
                ),
            ],
            options={
                "ordering": ["-created_at"],
            },
        ),
    ]
