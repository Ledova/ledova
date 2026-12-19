from pathlib import Path

from shared.db.install import function_source, install_database_sql


def install(apps, schema_editor):
    source = Path(__file__).with_suffix(".sql").read_text()
    particulars = Path(__file__).with_name("allotment.sql").read_text()
    names = (
        "tokens_guard_register_member_particulars",
        "tokens_register_particulars_snapshot",
        "tokens_register_allotment_decision_digest",
        "tokens_register_grant_decision_digest",
    )
    functions = "\n".join(function_source(particulars, name) for name in names)
    install_database_sql(f"{source}\n{functions}", schema_editor, table="tokens_registerpersonregistration")
