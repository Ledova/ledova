from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("assets", "0001_initial"),
        ("tokens", "0017_remove_trading"),
    ]

    operations = [
        migrations.AlterField(
            model_name="asset",
            name="price_source",
            field=models.CharField(choices=[("market", "Market price")], default="market", max_length=12, null=True),
        ),
    ]
