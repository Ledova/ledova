from django.conf import settings

from companies.db.guards import authority, disposal, workflow
from companies.db.guards.core import install as install_companies
from shared.db import atomic
from shared.db.install import guard_file
from shared.db.policy_sql import grant_reachable_tables
from shared.db.policy_sql import install as install_policies
from tokens.db.guards import (
    award_agreement,
    award_entitlement,
    award_person,
    class_details,
    class_lifecycle,
    entry_deletion,
    event_date,
    member_documents,
    mirror,
    people,
    transfer,
)
from tokens.db.guards.core import install as install_tokens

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

FAMILY_GUARDS = (
    authority.install,
    guard_file("companies", "signup_terms", table="companies_companysignuptermsacceptance"),
    transfer.install,
    mirror.install,
    event_date.install,
    award_agreement.install,
    award_entitlement.install,
    workflow.install,
    guard_file("tokens", "class_rights", table="tokens_classrightsrevision"),
    award_person.install,
    member_documents.install,
    mirror.install_member_validation,
    guard_file("tokens", "class_documents"),
    guard_file("tokens", "allotment_completion"),
    people.install,
    guard_file("tokens", "transfer_completion"),
    class_lifecycle.install,
    class_details.install,
    entry_deletion.install,
)

CREATE_ROLES = """
DO $$
DECLARE
    app_role   text := %(app)s;
    oper_role  text := %(operator)s;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = app_role) THEN
        EXECUTE format('CREATE ROLE %%I LOGIN', app_role);
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = oper_role) THEN
        EXECUTE format('CREATE ROLE %%I LOGIN', oper_role);
    END IF;

    EXECUTE format('ALTER ROLE %%I NOBYPASSRLS', app_role);
    EXECUTE format('ALTER ROLE %%I BYPASSRLS', oper_role);
    EXECUTE format('ALTER ROLE %%I BYPASSRLS', current_user);

    EXECUTE format('GRANT %%I, %%I TO %%I', app_role, oper_role, current_user);
    EXECUTE format('GRANT CONNECT ON DATABASE %%I TO %%I, %%I', current_database(), app_role, oper_role);
    EXECUTE format('GRANT USAGE ON SCHEMA public TO %%I, %%I', app_role, oper_role);
    EXECUTE format(
        'GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO %%I, %%I', app_role, oper_role
    );
    EXECUTE format('GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO %%I, %%I', app_role, oper_role);
    EXECUTE format(
        'ALTER DEFAULT PRIVILEGES FOR ROLE %%I IN SCHEMA public '
        'GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO %%I, %%I',
        current_user, app_role, oper_role
    );
    EXECUTE format(
        'ALTER DEFAULT PRIVILEGES FOR ROLE %%I IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO %%I, %%I',
        current_user, app_role, oper_role
    );
END
$$;
"""


def install(apps, schema_editor):
    if schema_editor.connection.vendor == "postgresql":
        with schema_editor.connection.cursor() as cursor:
            cursor.execute(CREATE_ROLES, {"app": settings.RLS_ROLES["app"], "operator": settings.RLS_ROLES["operator"]})
            cursor.execute("SHOW check_function_bodies")
            previous = cursor.fetchone()[0]
        with atomic(using=schema_editor.connection.alias):
            with schema_editor.connection.cursor() as cursor:
                cursor.execute("SELECT set_config('check_function_bodies', 'off', true)")
                for table, column in UNBOUNDED_NUMERIC_COLUMNS:
                    cursor.execute(f"ALTER TABLE {table} ALTER COLUMN {column} TYPE numeric")
            install_policies(schema_editor)
            grant_reachable_tables(schema_editor)
            for installer in (
                disposal.install,
                install_companies,
                guard_file("users", "core"),
                install_tokens,
                *FAMILY_GUARDS,
            ):
                installer(apps, schema_editor)
            with schema_editor.connection.cursor() as cursor:
                cursor.execute("SELECT set_config('check_function_bodies', %s, true)", [previous])
