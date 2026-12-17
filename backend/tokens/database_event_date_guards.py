from pathlib import Path

from shared.db.install import install_database_sql
from tokens.database_mirror_guards import _function

SOURCES = {
    "database_guards.sql": (
        "tokens_register_company_date_ready",
        "tokens_register_company_event_on",
        "tokens_register_transition_on",
        "tokens_project_register_entry",
        "tokens_register_transfer_ready",
        "tokens_register_transfer_decision_digest",
        "tokens_guard_register_transfer",
        "tokens_guard_transfer_register_entry",
    ),
    "database_award_guards.sql": (
        "tokens_employee_award_reversed",
        "tokens_employee_award_ended",
        "tokens_employee_award_latest_on",
        "tokens_employee_award_adjustments",
        "tokens_employee_award_vested_on",
        "tokens_employee_award_grant_matches",
        "tokens_register_grant_ready",
        "tokens_guard_register_grant",
    ),
    "database_allotment_guards.sql": (
        "tokens_register_allotment_ready",
        "tokens_register_allotment_decision_digest",
        "tokens_guard_register_allotment",
        "tokens_guard_allotment_register_entry",
        "tokens_guard_grant_register_entry",
        "tokens_register_grant_decision_digest",
    ),
}


def install(apps, schema_editor):
    statements = []
    for filename, names in SOURCES.items():
        source = Path(__file__).with_name(filename).read_text()
        statements.extend(_function(source, name) for name in names)
    install_database_sql("\n".join(statements), schema_editor)
