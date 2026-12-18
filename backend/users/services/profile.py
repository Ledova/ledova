from authentication.services.terms import accept_terms
from shared.db import atomic, scalar
from tokens.services.register_particulars import follow_profile

PARTICULARS = frozenset({"full_name", "residential_address"})


def _mark(actor_id):
    scalar("SELECT set_config('app.profile_save', %s, true)", [actor_id])


def save_profile(actor, serializer):
    with atomic():
        _mark(str(actor.pk))
        if serializer.validated_data.pop("terms_version", None) is not None:
            accept_terms(actor)
        profile = serializer.save()
        _mark("")
        if PARTICULARS & serializer.validated_data.keys():
            follow_profile(actor, profile)
    return profile
