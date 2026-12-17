from pathlib import Path

from shared.db.roles import quoted_roles
from tokens.database_mirror_guards import _function


def install(apps, schema_editor):
    if schema_editor.connection.vendor != "postgresql":
        return
    source = Path(__file__).with_name("database_guards.sql").read_text()
    with schema_editor.connection.cursor() as cursor:
        operator, migrate, app = quoted_roles(cursor, ("operator", "migrate", "app"))
        cursor.execute(
            _function(source, "companies_guard_administration")
            .replace("@OPERATOR_ROLE@", operator)
            .replace("@MIGRATE_ROLE@", migrate)
            .replace("@APP_ROLE@", app)
        )
