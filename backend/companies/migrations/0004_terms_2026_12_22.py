from django.db import migrations

from shared.db.install import function_source, guard_path, install_database_sql

REPLACED = (
    ("authentication", "terms", "authentication_guard_terms_acceptance"),
    ("companies", "authority", "companies_guard_initial_appointment"),
    ("companies", "signup_terms", "companies_guard_signup_terms_acceptance"),
)


def install_current_terms(apps, schema_editor):
    replaced = (function_source(guard_path(app, name).read_text(), function) for app, name, function in REPLACED)
    install_database_sql("\n".join(replaced), schema_editor)


class Migration(migrations.Migration):

    dependencies = [
        ("companies", "0003_remove_legacy_owner_sources"),
        ("authentication", "0002_terms_guards"),
    ]

    operations = [migrations.RunPython(install_current_terms, migrations.RunPython.noop)]
