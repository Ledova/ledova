from pathlib import Path

from shared.db.install import install_database_sql
from shared.db.roles import quoted_roles

SQL = Path(__file__).with_suffix(".sql").read_text()
AWARD_SQL = Path(__file__).with_name("database_award_guards.sql").read_text()
ALLOTMENT_SQL = Path(__file__).with_name("database_allotment_guards.sql").read_text()
MEMBER_SQL = Path(__file__).with_name("database_member_guards.sql").read_text()
MEMBER_TABLES = (
    "tokens_memberinvitation",
    "tokens_memberassociation",
    "tokens_memberassociationrevocation",
)
RESTRICTED_TABLES = (
    *MEMBER_TABLES,
    "tokens_registeragreement",
    "tokens_registercontribution",
    "tokens_registerallotment",
    "tokens_registerallotmentdecision",
    "tokens_registeraward",
    "tokens_registerawardvesting",
)


def install(apps, schema_editor):
    source = "\n".join((SQL, AWARD_SQL, ALLOTMENT_SQL, MEMBER_SQL))
    if not install_database_sql(source, schema_editor):
        return
    with schema_editor.connection.cursor() as cursor:
        for table in (
            *MEMBER_TABLES,
            "tokens_registeraward",
            "tokens_registerawardvesting",
            "tokens_registeragreement",
            "tokens_registercontribution",
            "tokens_registerallotment",
            "tokens_registerallotmentdecision",
        ):
            cursor.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY")
            cursor.execute(f"ALTER TABLE {table} FORCE ROW LEVEL SECURITY")
        app_role, operator_role = quoted_roles(cursor, (), ("app", "operator"))
        for table in RESTRICTED_TABLES:
            cursor.execute(f"REVOKE ALL ON {table} FROM {app_role}")
            cursor.execute(f"GRANT SELECT, INSERT, UPDATE, DELETE ON {table} TO {operator_role}")
