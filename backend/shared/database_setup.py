from django.conf import settings

from shared.db import atomic
from shared.db.install import Guard, guard_path, install_guards
from shared.db.policy_sql import grant_reachable_tables
from shared.db.policy_sql import install as install_policies

UNBOUNDED_NUMERIC_COLUMNS = (
    ("tokens_registeraward", "shares"),
    ("tokens_registerawardvesting", "shares"),
    ("tokens_registerawardend", "unvested_shares"),
    ("tokens_registerawardend", "vested_shares"),
    ("tokens_registerawardvestingreversal", "reversed_shares"),
    ("tokens_registerallotment", "shares"),
    ("tokens_registerallotment", "consideration"),
    ("tokens_registercontribution", "amount"),
)

DATABASE_GUARDS = (
    Guard("companies", "disposal"),
    Guard("companies", "disposal_receipt", if_table="companies_companydisposal"),
    Guard("companies", "authority"),
    Guard("companies", "core"),
    Guard("users", "core"),
    Guard("tokens", "core"),
    Guard("tokens", "award", ("tokens_registeraward", "tokens_registerawardvesting")),
    Guard(
        "tokens",
        "allotment",
        (
            "tokens_registeragreement",
            "tokens_registercontribution",
            "tokens_registerallotment",
            "tokens_registerallotmentdecision",
        ),
    ),
    Guard(
        "tokens",
        "member",
        ("tokens_memberinvitation", "tokens_memberassociation", "tokens_memberassociationrevocation"),
    ),
    Guard("companies", "signup_terms", ("companies_companysignuptermsacceptance",)),
    Guard("tokens", "mirror"),
    Guard("tokens", "award_entitlement", ("tokens_registerawardend", "tokens_registerawardvestingreversal")),
    Guard("tokens", "class_rights", ("tokens_classrightsrevision",)),
    Guard("tokens", "award_person"),
    Guard("tokens", "member_documents", ("tokens_registermemberdocument",)),
    Guard("tokens", "allotment_completion"),
    Guard("tokens", "people", ("tokens_registerpersonregistration",)),
    Guard("tokens", "transfer_completion"),
    Guard("tokens", "class_lifecycle"),
    Guard("tokens", "class_details", ("tokens_classdetailsrevision",), if_table="tokens_classdetailsrevision"),
    Guard("tokens", "entry_deletion"),
)

AUTHENTICATION_TERMS = (Guard("authentication", "terms", ("authentication_termsacceptance",)),)


def install(apps, schema_editor):
    if schema_editor.connection.vendor == "postgresql":
        with schema_editor.connection.cursor() as cursor:
            cursor.execute(
                guard_path("shared", "roles").read_text(),
                {"app": settings.RLS_ROLES["app"], "operator": settings.RLS_ROLES["operator"]},
            )
            cursor.execute("SHOW check_function_bodies")
            previous = cursor.fetchone()[0]
        with atomic(using=schema_editor.connection.alias):
            with schema_editor.connection.cursor() as cursor:
                cursor.execute("SELECT set_config('check_function_bodies', 'off', true)")
                for table, column in UNBOUNDED_NUMERIC_COLUMNS:
                    cursor.execute(f"ALTER TABLE {table} ALTER COLUMN {column} TYPE numeric")
            install_policies(schema_editor)
            grant_reachable_tables(schema_editor)
            install_guards(schema_editor, DATABASE_GUARDS)
            with schema_editor.connection.cursor() as cursor:
                cursor.execute("SELECT set_config('check_function_bodies', %s, true)", [previous])
