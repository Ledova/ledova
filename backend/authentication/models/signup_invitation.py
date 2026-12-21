from django.db import models

from shared.models import BaseModel


class SignupInvitation(BaseModel):
    email = models.CharField(max_length=254, unique=True)
    may_register_company = models.BooleanField(
        default=False, help_text="Also lets this person register a new company here."
    )

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return str(self.pk)
