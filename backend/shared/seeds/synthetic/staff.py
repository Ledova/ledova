from datetime import timedelta

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission

from shared.db import atomic
from shared.seeds.demo import DEMO_ADMIN_EMAIL

User = get_user_model()

PERMISSIONS = {
    "compliance": (
        "users.view_userprofile",
        "users.view_useraccount",
        "users.change_useraccount",
        "users.view_financialprofile",
    ),
    "operations": (
        "companies.view_company",
        "companies.change_company",
        "tokens.view_sharetoken",
        "tokens.change_sharetoken",
        "tokens.view_registerimport",
        "operators.view_operator",
        "operators.change_operator",
        "users.view_useraccount",
        "users.view_userprofile",
    ),
    "former": ("companies.view_company",),
}


def permissions(names):
    found = []
    for name in names:
        app_label, codename = name.split(".")
        found.append(Permission.objects.get(content_type__app_label=app_label, codename=codename))
    return found


def seed_staff_member(member, seeded):
    with atomic():
        user = User.objects.create_user(
            email=member.email,
            password=None,
            is_staff=True,
            is_active=member.left_at is None,
            is_email_verified=True,
            date_joined=member.joined_at,
            last_login=member.last_login,
        )
        user.user_permissions.set(permissions(PERMISSIONS[member.key]))
    seeded.users[member.key] = user
    return user


def adopt_superuser(seeded, staff_joined):
    superuser = User.objects.get(email=DEMO_ADMIN_EMAIL)
    User.objects.filter(pk=superuser.pk).update(date_joined=staff_joined - timedelta(days=3))
    seeded.users["admin"] = superuser
