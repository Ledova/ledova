from pathlib import Path

from shared.db.roles import quoted_roles
from tokens.database_mirror_guards import _function


def install(apps, schema_editor):
    if schema_editor.connection.vendor != "postgresql":
        return
    source = Path(__file__).with_name("database_award_guards.sql").read_text()
    with schema_editor.connection.cursor() as cursor:
        operator, migrate, app = quoted_roles(cursor, ("operator", "migrate", "app"))
        for name in ("tokens_register_grant_terms_evidence_matches", "tokens_guard_register_grant"):
            statement = _function(source, name)
            cursor.execute(
                statement.replace("__OPERATOR__", operator).replace("__MIGRATE__", migrate).replace("__APP__", app)
            )
