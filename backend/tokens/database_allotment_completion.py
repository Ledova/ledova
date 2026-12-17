from pathlib import Path

from shared.db.roles import quoted_roles


def install(apps, schema_editor):
    if schema_editor.connection.vendor != "postgresql":
        return
    source = Path(__file__).with_suffix(".sql").read_text()
    with schema_editor.connection.cursor() as cursor:
        operator, migrate = quoted_roles(cursor, ("operator", "migrate"))
        cursor.execute(source.replace("__OPERATOR__", operator).replace("__MIGRATE__", migrate))
