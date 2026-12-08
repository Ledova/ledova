import re

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured, ValidationError
from django.db import models

SINGLETON_PK = 1


def _digits(value: str) -> str:
    return re.sub(r"[\s-]", "", value or "")


class Operator(models.Model):

    id = models.PositiveSmallIntegerField(primary_key=True, default=SINGLETON_PK, editable=False)

    name = models.CharField(max_length=120)
    legal_name = models.CharField(max_length=255, blank=True)
    abn = models.CharField(max_length=14, blank=True)
    contact_email = models.EmailField(blank=True)
    website = models.URLField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Operator"
        verbose_name_plural = "Operator"
        constraints = [
            models.CheckConstraint(condition=models.Q(id=SINGLETON_PK), name="operators_operator_single_row"),
        ]

    def __str__(self):
        return self.name

    @classmethod
    def get(cls) -> "Operator":
        operator, _ = cls.objects.get_or_create(pk=SINGLETON_PK, defaults={"name": settings.OPERATOR_NAME})
        return operator

    @classmethod
    def configured(cls) -> "Operator":
        operator = cls.objects.filter(pk=SINGLETON_PK).first()
        if operator is None:
            raise ImproperlyConfigured("Operator configuration is missing.")
        return operator

    def save(self, *args, **kwargs):
        self.id = SINGLETON_PK
        if self._state.adding and Operator.objects.filter(pk=SINGLETON_PK).exists():
            raise ValidationError("Only one operator row can exist; edit the existing one.")
        super().save(*args, **kwargs)

    def clean(self):
        errors = {}
        self.abn = _digits(self.abn)
        if self.abn and not re.fullmatch(r"\d{11}", self.abn):
            errors["abn"] = "ABN must be exactly 11 digits."
        if errors:
            raise ValidationError(errors)
