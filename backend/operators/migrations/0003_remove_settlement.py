from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ("operators", "0002_remove_identity_requirements"),
        ("tokens", "0017_remove_trading"),
    ]

    operations = [
        migrations.RemoveField(
            model_name="operator",
            name="issued_stablecoin",
        ),
        migrations.RemoveField(
            model_name="operator",
            name="receiving_wallet_chain",
        ),
        migrations.RemoveField(
            model_name="operator",
            name="supported_settlement_assets",
        ),
    ]
