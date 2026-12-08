from django.db import models


class DerivesCompanyFromToken(models.Model):

    class Meta:
        abstract = True

    def save(self, *args, **kwargs):
        if self.company_id is None and self.token_id is not None:
            self.company_id = self.token.company_id
        super().save(*args, **kwargs)


class DerivesOwnerFromToken(models.Model):

    class Meta:
        abstract = True

    def save(self, *args, **kwargs):
        if self.owner_id is None and self.token_id is not None:
            self.owner_id = self.token.company.owner_id
        super().save(*args, **kwargs)
