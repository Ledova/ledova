from django.db import models


class ShareTokenType(models.TextChoices):
    ORDINARY = "ordinary", "Ordinary"
    PREFERENCE = "preference", "Preference"
    REDEEMABLE = "redeemable", "Redeemable"


class HolderType(models.TextChoices):
    MEMBER = "member", "Member"
    UNIDENTIFIED = "unidentified", "Unidentified"


IDENTITY_PARTICULARS = "particulars"
IDENTITY_NONE = "none"

IDENTITY_LABELS = {
    IDENTITY_PARTICULARS: "Recorded register particulars",
    IDENTITY_NONE: "Not identified",
}
