from pathlib import Path

from django.conf import settings
from django.db import migrations, models

from companies import authority_guards
from shared.db.install import install_database_sql
from shared.db.policy_sql import install as install_policies
from tokens.database_mirror_guards import _function

COMPANIES = Path(authority_guards.__file__).parent
DATABASE_GUARDS = COMPANIES / "database_guards.sql"
DISPOSAL_GUARDS = COMPANIES / "disposal_guards.sql"

REMOVED = """
DROP TRIGGER IF EXISTS companies_legacy_owner_source_identity ON companies_companylegacyownersource;
DROP FUNCTION IF EXISTS public.companies_guard_legacy_owner_source();
"""


def remove_legacy_owner_guards(apps, schema_editor):
    if schema_editor.connection.vendor != "postgresql":
        return
    with schema_editor.connection.cursor() as cursor:
        cursor.execute("SET LOCAL row_security = off")
        cursor.execute("SELECT count(*) FROM companies_companylegacyownersource")
        found = cursor.fetchone()[0]
    if found:
        raise RuntimeError(
            f"Found {found} legacy owner source(s) from the removed seed path; "
            "reset this database (make dev-clean) before migrating."
        )
    install_database_sql(
        "\n".join(
            (
                _function(DATABASE_GUARDS.read_text(), "companies_locked_administration"),
                _function(authority_guards.SQL, "companies_guard_initial_appointment"),
                _function(DISPOSAL_GUARDS.read_text(), "companies_guard_disposal"),
            )
        ),
        schema_editor,
    )
    install_policies(schema_editor)
    schema_editor.execute(REMOVED)


class Migration(migrations.Migration):

    dependencies = [
        ("companies", "0002_remove_company_activation"),
        ("shared", "0001_database_guards"),
        ("users", "0001_initial"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.RunPython(remove_legacy_owner_guards, migrations.RunPython.noop),
        migrations.RemoveField(
            model_name="companylegacyownersource",
            name="company",
        ),
        migrations.RemoveField(
            model_name="companylegacyownersource",
            name="owner",
        ),
        migrations.RemoveField(
            model_name="companylegacyownersource",
            name="owner_profile",
        ),
        migrations.RemoveConstraint(
            model_name="companyappointment",
            name="companies_one_initial_appointment_per_company",
        ),
        migrations.RemoveConstraint(
            model_name="companyappointment",
            name="companies_appointment_exact_source",
        ),
        migrations.AddConstraint(
            model_name="companyappointment",
            constraint=models.UniqueConstraint(
                condition=models.Q(("request__isnull", False)),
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
                        ("request__isnull", False),
                    ),
                    models.Q(
                        ("declaration_text__isnull", False),
                        ("declaration_version__isnull", False),
                        ("invitation__isnull", False),
                        ("request__isnull", True),
                    ),
                    _connector="OR",
                ),
                name="companies_appointment_exact_source",
            ),
        ),
        migrations.RemoveField(
            model_name="companyappointment",
            name="legacy_owner",
        ),
        migrations.DeleteModel(
            name="CompanyLegacyOwnerSource",
        ),
    ]
