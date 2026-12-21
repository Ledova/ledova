from django import forms
from django.contrib import admin

from authentication.email import EmailError, normalize_email
from authentication.models import SignupInvitation


class SignupInvitationForm(forms.ModelForm):
    email = forms.CharField(max_length=254, strip=False, widget=forms.EmailInput)

    class Meta:
        model = SignupInvitation
        fields = ("email", "may_register_company")

    def clean_email(self):
        try:
            return normalize_email(self.cleaned_data["email"])
        except EmailError:
            raise forms.ValidationError("Enter a valid email address.", code="invalid") from None


@admin.register(SignupInvitation)
class SignupInvitationAdmin(admin.ModelAdmin):
    form = SignupInvitationForm
    list_display = ("email", "may_register_company", "created_at")
    list_filter = ("may_register_company",)
    search_fields = ("email",)
