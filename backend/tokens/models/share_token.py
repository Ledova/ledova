from django.core.validators import MaxValueValidator
from django.db import models

from shared.models import BaseModel
from tokens.querysets import ShareTokenQuerySet

from .choices import ShareTokenType


class ShareToken(BaseModel):
    company = models.ForeignKey(
        "companies.Company",
        on_delete=models.PROTECT,
        related_name="tokens",
    )

    name = models.CharField(max_length=100)
    symbol = models.CharField(max_length=10)
    token_type = models.CharField(
        max_length=20,
        choices=ShareTokenType.choices,
        default=ShareTokenType.ORDINARY,
    )

    total_supply = models.CharField(max_length=78)
    decimals = models.PositiveSmallIntegerField(default=0, validators=[MaxValueValidator(0)])
    is_transferable = models.BooleanField(default=True)
    is_divisible = models.BooleanField(default=False)

    objects = ShareTokenQuerySet.as_manager()

    class Meta:
        verbose_name = "Share Token"
        verbose_name_plural = "Share Tokens"
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(condition=models.Q(decimals=0), name="share_token_whole_units"),
            models.UniqueConstraint(fields=["company", "symbol"], name="unique_company_symbol"),
        ]

    def __str__(self):
        return f"{self.name} ({self.symbol})"
