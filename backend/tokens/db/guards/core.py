from pathlib import Path

from shared.db.install import install_database_sql

SQL = Path(__file__).with_suffix(".sql").read_text()
AWARD_SQL = Path(__file__).with_name("award.sql").read_text()
ALLOTMENT_SQL = Path(__file__).with_name("allotment.sql").read_text()
MEMBER_SQL = Path(__file__).with_name("member.sql").read_text()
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
    install_database_sql(source, schema_editor, extra_tables=RESTRICTED_TABLES)
