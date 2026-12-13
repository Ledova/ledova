from django.conf import settings
from django.db import migrations, models

from tokens import database_guards
from tokens.database_mirror_guards import _function

REPLACED = (
    (database_guards.AWARD_SQL, "tokens_register_grant_completion_digest"),
    (database_guards.AWARD_SQL, "tokens_guard_register_grant_decision"),
    (database_guards.SQL, "tokens_check_register_grant_decision"),
)


def install(apps, schema_editor):
    if schema_editor.connection.vendor != "postgresql":
        return
    with schema_editor.connection.cursor() as cursor:
        cursor.execute(
            "SELECT quote_literal(%s), quote_literal(%s), quote_literal(%s)",
            [settings.RLS_ROLES["operator"], settings.RLS_ROLES["migrate"], settings.RLS_ROLES["app"]],
        )
        operator, migrate, app = cursor.fetchone()
        for source, name in REPLACED:
            cursor.execute(
                _function(source, name)
                .replace("__OPERATOR__", operator)
                .replace("__MIGRATE__", migrate)
                .replace("__APP__", app)
            )


class Migration(migrations.Migration):
    dependencies = [("tokens", "0022_import_commit_authority")]
    operations = [
        migrations.AddField(
            model_name="registergrantdecision",
            name="completion_approval_appointment",
            field=models.ForeignKey(
                "companies.CompanyAppointment", on_delete=models.PROTECT, related_name="+", null=True, editable=False
            ),
        ),
        migrations.RunPython(install),
    ]
