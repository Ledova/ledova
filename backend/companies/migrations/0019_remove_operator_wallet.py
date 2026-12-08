from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ("companies", "0018_terms_2026_11_22"),
        ("tokens", "0018_retire_chain_guards"),
    ]

    operations = [
        migrations.RemoveField(
            model_name="company",
            name="operator_wallet",
        ),
    ]
