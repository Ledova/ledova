from django.db import migrations

from authentication import terms_guards


class Migration(migrations.Migration):

    dependencies = [
        ("authentication", "0001_initial"),
        ("shared", "0001_database_guards"),
    ]

    operations = [migrations.RunPython(terms_guards.install)]
