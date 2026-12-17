from pathlib import Path

from companies.authority_guards import install as install_authority
from shared.db.roles import quoted_roles

SQL = Path(__file__).with_suffix(".sql").read_text()


def install(apps, schema_editor):
    if schema_editor.connection.vendor != "postgresql":
        return
    install_authority(apps, schema_editor)
    with schema_editor.connection.cursor() as cursor:
        operator, migrate, app = quoted_roles(cursor, ("operator", "migrate", "app"))
        cursor.execute(
            SQL.replace("@OPERATOR_ROLE@", operator).replace("@MIGRATE_ROLE@", migrate).replace("@APP_ROLE@", app)
        )
