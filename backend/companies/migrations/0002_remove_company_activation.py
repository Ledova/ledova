from django.db import migrations

DROP_ACTIVATION_GUARD = """
DROP TRIGGER IF EXISTS companies_activation_receipt ON companies_companyactivation;
DROP FUNCTION IF EXISTS public.companies_guard_activation();
"""


def drop_activation_guard(apps, schema_editor):
    if schema_editor.connection.vendor == "postgresql":
        schema_editor.execute(DROP_ACTIVATION_GUARD)


class Migration(migrations.Migration):

    dependencies = [
        ("companies", "0001_initial"),
        ("shared", "0001_database_guards"),
    ]

    operations = [
        migrations.RunPython(drop_activation_guard, migrations.RunPython.noop),
        migrations.RemoveConstraint(
            model_name="companyactivation",
            name="companies_one_activation_per_key",
        ),
        migrations.DeleteModel(
            name="CompanyActivation",
        ),
    ]
