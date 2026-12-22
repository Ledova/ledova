from django import forms
from django.contrib import admin
from django.contrib.admin.forms import (
    AdminPasswordChangeForm as AdminSelfPasswordChangeForm,
)
from django.contrib.auth.admin import UserAdmin
from django.contrib.auth.forms import (
    AdminPasswordChangeForm,
    BaseUserCreationForm,
    UserChangeForm,
)
from django.core.exceptions import PermissionDenied
from django.utils.translation import gettext_lazy as _

from authentication.email import EmailError, normalize_email
from authentication.managers.user import EmailLookupState
from authentication.models.user import CustomUser
from authentication.services.tokens import TokenService
from shared.db import atomic
from users.models import UserAccount


def clean_destination_key(raw_email, owner_pk=None):
    try:
        destination_key = normalize_email(raw_email)
    except EmailError:
        raise forms.ValidationError("Enter a valid email address.", code="invalid") from None
    lookup = CustomUser.objects.resolve_email(destination_key)
    holder_pk = lookup.user.pk if lookup.state is EmailLookupState.UNIQUE else None
    if lookup.state is not EmailLookupState.ABSENT and (owner_pk is None or holder_pk != owner_pk):
        raise forms.ValidationError("Email is unavailable.", code="unavailable")
    return destination_key


class CustomUserCreationForm(BaseUserCreationForm):
    email = forms.CharField(max_length=254, strip=False, widget=forms.EmailInput)

    class Meta:
        model = CustomUser
        fields = ("email",)

    def clean_email(self):
        return clean_destination_key(self.cleaned_data["email"])


class CustomUserChangeForm(UserChangeForm):
    email = forms.CharField(max_length=254, strip=False, widget=forms.EmailInput)

    class Meta(UserChangeForm.Meta):
        model = CustomUser

    def clean_email(self):
        return clean_destination_key(self.cleaned_data["email"], owner_pk=self.instance.pk)


def save_locked_password_change(form, save, commit=True, check_old_password=False):
    if not commit:
        return save(commit=False)
    with atomic():
        form.user = CustomUser.objects.select_for_update(no_key=True).get(pk=form.user.pk)
        if check_old_password and not form.user.check_password(form.cleaned_data["old_password"]):
            raise PermissionDenied
        user = save()
        TokenService.revoke_all(user)
        return user


class CustomAdminPasswordChangeForm(AdminPasswordChangeForm):
    def save(self, commit=True):
        return save_locked_password_change(self, super().save, commit)


class CustomAdminSelfPasswordChangeForm(AdminSelfPasswordChangeForm):
    def save(self, commit=True):
        return save_locked_password_change(self, super().save, commit, check_old_password=True)


class CustomUserAdmin(UserAdmin):
    model = CustomUser
    form = CustomUserChangeForm
    add_form = CustomUserCreationForm
    change_password_form = CustomAdminPasswordChangeForm
    list_display = ("email", "is_active", "is_staff", "is_email_verified")
    list_filter = ("is_active", "is_staff", "is_email_verified")
    search_fields = ("email",)
    ordering = ("email",)

    fieldsets = (
        (None, {"fields": ("email", "password")}),
        (_("Personal info"), {"fields": ("is_email_verified",)}),
        (_("Permissions"), {"fields": ("is_active", "is_staff", "is_superuser", "groups", "user_permissions")}),
        (_("Important dates"), {"fields": ("last_login", "date_joined")}),
    )

    add_fieldsets = (
        (
            None,
            {
                "classes": ("wide",),
                "fields": ("email", "password1", "password2"),
            },
        ),
    )

    def has_add_permission(self, request):
        return request.user.is_superuser and super().has_add_permission(request)

    def get_readonly_fields(self, request, obj=None):
        fields = super().get_readonly_fields(request, obj)
        if request.user.is_superuser:
            return fields
        return (
            *fields,
            "email",
            "is_email_verified",
            "password",
            "is_staff",
            "is_superuser",
            "groups",
            "user_permissions",
        )

    def get_fieldsets(self, request, obj=None):
        fieldsets = super().get_fieldsets(request, obj)
        if request.user.is_superuser:
            return fieldsets
        return [
            (title, {**options, "fields": tuple(field for field in options["fields"] if field != "password")})
            for title, options in fieldsets
        ]

    def user_change_password(self, request, id, form_url=""):
        if not request.user.is_superuser:
            raise PermissionDenied
        return super().user_change_password(request, id, form_url)

    def save_model(self, request, obj, form, change):
        with atomic():
            if change:
                UserAccount.objects.select_for_update(no_key=True, of=("self",)).filter(user_profile__user=obj).first()
            previous = CustomUser.objects.select_for_update(no_key=True).get(pk=obj.pk) if change else None
            if previous is not None:
                obj.password = previous.password
                if not request.user.is_superuser:
                    for field in ("email", "is_email_verified", "is_staff", "is_superuser"):
                        setattr(obj, field, getattr(previous, field))
            email_changed = previous is not None and previous.email != obj.email
            if email_changed:
                obj.is_email_verified = False
            super().save_model(request, obj, form, change)
            if email_changed:
                UserAccount.objects.filter(user_profile__user=obj).update(closure_notice_sent_at=None)
            if email_changed or (previous is not None and previous.is_active and not obj.is_active):
                TokenService.revoke_all(obj)


admin.site.password_change_form = CustomAdminSelfPasswordChangeForm
admin.site.register(CustomUser, CustomUserAdmin)
