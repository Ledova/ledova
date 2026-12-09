from django.conf import settings
from django.db import migrations

from tokens import database_guards
from tokens.database_mirror_guards import _function

REPLACED = (
    (database_guards.SQL, "tokens_register_transfer_decision_digest"),
    (database_guards.AWARD_SQL, "tokens_register_grant_ready"),
    (database_guards.ALLOTMENT_SQL, "tokens_register_allotment_ready"),
    (database_guards.ALLOTMENT_SQL, "tokens_register_allotment_decision_digest"),
    (database_guards.ALLOTMENT_SQL, "tokens_register_grant_decision_digest"),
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
    dependencies = [("tokens", "0020_entry_guard_messages")]
    operations = [
        migrations.RunPython(install, migrations.RunPython.noop),
        migrations.RemoveField(model_name="sharetoken", name="total_supply"),
    ]
