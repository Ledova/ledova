from django.conf import settings
from django.db import migrations

from tokens import database_guards
from tokens.database_mirror_guards import _function

REPLACED = ("tokens_guard_allotment_register_entry", "tokens_guard_grant_register_entry")


def install(apps, schema_editor):
    if schema_editor.connection.vendor != "postgresql":
        return
    with schema_editor.connection.cursor() as cursor:
        cursor.execute(
            "SELECT quote_literal(%s), quote_literal(%s), quote_literal(%s)",
            [settings.RLS_ROLES["operator"], settings.RLS_ROLES["migrate"], settings.RLS_ROLES["app"]],
        )
        operator, migrate, app = cursor.fetchone()
        for name in REPLACED:
            cursor.execute(
                _function(database_guards.ALLOTMENT_SQL, name)
                .replace("__OPERATOR__", operator)
                .replace("__MIGRATE__", migrate)
                .replace("__APP__", app)
            )


class Migration(migrations.Migration):
    dependencies = [("tokens", "0019_remove_chain")]
    operations = [migrations.RunPython(install, migrations.RunPython.noop)]
