from pathlib import Path

from shared.db.install import install_database_sql
from shared.db.roles import quoted_roles


def install(apps, schema_editor):
    source = Path(__file__).with_suffix(".sql").read_text()
    if not install_database_sql(source, schema_editor):
        return
    with schema_editor.connection.cursor() as cursor:
        operator_role, migrate_role = quoted_roles(cursor, (), ("operator", "migrate"))
        cursor.execute("REVOKE ALL ON FUNCTION tokens_class_details_available(uuid, boolean) FROM PUBLIC")
        cursor.execute(
            "GRANT EXECUTE ON FUNCTION tokens_class_details_available(uuid, boolean) "
            f"TO {operator_role}, {migrate_role}"
        )

        cursor.execute("REVOKE ALL ON FUNCTION tokens_class_deletion_reason(uuid) FROM PUBLIC")
        cursor.execute(
            f"GRANT EXECUTE ON FUNCTION tokens_class_deletion_reason(uuid) TO {operator_role}, {migrate_role}"
        )

        cursor.execute("REVOKE ALL ON FUNCTION tokens_class_history_empty(uuid) FROM PUBLIC")
        cursor.execute(f"GRANT EXECUTE ON FUNCTION tokens_class_history_empty(uuid) TO {operator_role}, {migrate_role}")
