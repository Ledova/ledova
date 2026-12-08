from django.db import models


class PriceSource(models.TextChoices):
    MARKET = "market", "Market price"


VALUE_SOURCE_CHOICES = [*PriceSource.choices, ("unpriced", "Unpriced")]
