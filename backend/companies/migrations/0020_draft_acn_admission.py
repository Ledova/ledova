from django.db import migrations, models

import companies.validators


class Migration(migrations.Migration):
    dependencies = [("companies", "0019_remove_operator_wallet")]

    operations = [
        migrations.AlterField(
            model_name="company",
            name="acn",
            field=models.CharField(max_length=11, validators=[companies.validators.validate_acn]),
        ),
        migrations.AddConstraint(
            model_name="company",
            constraint=models.UniqueConstraint(
                fields=("acn",), condition=~models.Q(status="draft"), name="companies_registered_acn_unique"
            ),
        ),
    ]
