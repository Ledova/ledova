from pathlib import Path

from shared.db.install import install_database_sql
from tokens.database_mirror_guards import _function


def install(apps, schema_editor):
    source = Path(__file__).with_suffix(".sql").read_text()
    particulars = Path(__file__).with_name("database_allotment_guards.sql").read_text()
    names = (
        "tokens_guard_register_member_particulars",
        "tokens_register_particulars_snapshot",
        "tokens_register_allotment_decision_digest",
        "tokens_register_grant_decision_digest",
    )
    functions = "\n".join(_function(particulars, name) for name in names)
    install_database_sql(f"{source}\n{functions}", schema_editor, table="tokens_registerpersonregistration")
