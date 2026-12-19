from django.contrib import admin, messages
from django.http import HttpResponseRedirect
from django.shortcuts import render
from django.urls import reverse
from django.utils.html import format_html
from rest_framework.exceptions import APIException

from companies.admin.company_transitions import (
    STATUS_BUTTONS,
    STATUS_COLORS,
    TRANSITIONS,
    TransitionForm,
)
from companies.constants import (
    COMPANY_ADDRESS_FIELDS,
    COMPANY_IDENTITY_FIELDS,
    OFFICEHOLDER_FIELDS,
)
from companies.models import Company
from companies.services import transition_company
from companies.services.administration import company_administrative_access
from companies.services.editing import EDITABLE_FIELDS, update_company
from shared.utils.admin_actions import admin_action_re_path
from shared.utils.admin_display import action_buttons
from shared.utils.admin_readonly import NoAddDeleteAdmin

BADGE_STYLE = "padding: 3px 8px; border-radius: 3px; font-size: 11px;"


@admin.register(Company)
class CompanyAdmin(NoAddDeleteAdmin, admin.ModelAdmin):
    list_display = [
        "name",
        "acn",
        "company_type",
        "status_badge",
        "owner_email",
        "city",
        "state",
        "created_at",
    ]
    list_filter = ["status", "company_type", "state", "created_at"]
    search_fields = ["name", "trading_name", "acn", "abn", "owner__email"]
    readonly_fields = [
        "status",
        *OFFICEHOLDER_FIELDS,
        "warning_reason",
        "suspension_reason",
        "delisting_reason",
        "uuid",
        "activated_at",
        "warning_issued_at",
        "suspended_at",
        "delisted_at",
        "created_at",
        "updated_at",
        "status_actions",
    ]
    ordering = ["-created_at"]

    fieldsets = [
        (
            "Company Information",
            {
                "fields": [
                    "uuid",
                    "owner",
                    *COMPANY_IDENTITY_FIELDS,
                ]
            },
        ),
        (
            "Status & Actions",
            {
                "fields": [
                    "status",
                    "activated_at",
                    "status_actions",
                ],
            },
        ),
        (
            "Officeholder declaration",
            {
                "fields": [
                    *OFFICEHOLDER_FIELDS,
                ]
            },
        ),
        (
            "Compliance",
            {
                "fields": [
                    "warning_reason",
                    "warning_issued_at",
                    "suspension_reason",
                    "suspended_at",
                    "delisting_reason",
                    "delisted_at",
                ],
                "classes": ["collapse"],
            },
        ),
        (
            "Contact Information",
            {
                "fields": [
                    "phone",
                ]
            },
        ),
        (
            "Address",
            {
                "fields": [
                    *COMPANY_ADDRESS_FIELDS,
                ]
            },
        ),
        (
            "Additional Information",
            {
                "fields": [
                    "description",
                    "industry",
                    "founded_year",
                ],
                "classes": ["collapse"],
            },
        ),
        (
            "Timestamps",
            {
                "fields": [
                    "created_at",
                    "updated_at",
                ],
                "classes": ["collapse"],
            },
        ),
    ]

    actions = []

    @admin.display(description="Status", ordering="status")
    def status_badge(self, obj):
        color = STATUS_COLORS.get(obj.status, "#777777")
        background, text = color if isinstance(color, tuple) else (color, "white")
        return format_html(
            '<span style="background-color: {}; color: {}; {}">{}</span>',
            background,
            text,
            BADGE_STYLE,
            obj.get_status_display(),
        )

    def get_urls(self):
        custom_urls = [
            admin_action_re_path(
                self,
                rf"^(?P<uuid>[0-9a-f-]+)/(?P<action>{'|'.join(TRANSITIONS)})/$",
                "companies_company_transition",
                self.transition_view,
            ),
        ]
        return custom_urls + super().get_urls()

    def get_readonly_fields(self, request, obj=None):
        readonly = list(super().get_readonly_fields(request, obj))
        if obj is None:
            return readonly
        access = company_administrative_access(obj, request.user)
        if "admin" not in access["capabilities"] and not access["draft_setup"]:
            readonly.extend(EDITABLE_FIELDS)
        readonly.append("owner")
        return readonly

    def get_queryset(self, request):
        queryset = super().get_queryset(request)
        match = getattr(request, "resolver_match", None)
        if request.method == "POST" and match and match.url_name == "companies_company_change":
            return queryset.select_for_update()
        return queryset

    def save_model(self, request, obj, form, change):
        changes = {field: form.cleaned_data[field] for field in form.changed_data if field in EDITABLE_FIELDS}
        if changes:
            update_company(obj, changes, actor=request.user)
        obj.refresh_from_db()

    def owner_email(self, obj):
        return obj.email

    owner_email.short_description = "Email"
    owner_email.admin_order_field = "owner__email"

    @admin.display(description="Quick Actions")
    def status_actions(self, obj):
        if obj.pk is None:
            return "-"
        return action_buttons(
            [
                (
                    label,
                    reverse("admin:companies_company_transition", args=[obj.uuid, slug]) if slug is not None else None,
                    *colors,
                )
                for label, slug, *colors in STATUS_BUTTONS.get(obj.status, [])
            ]
        )

    def transition_view(self, request, company, action):
        spec = TRANSITIONS[action]
        change_url = reverse("admin:companies_company_change", args=[company.pk])
        attestation_required = (
            action in ("resolve-warning", "reinstate")
            and not company.has_officeholder_attestation
            and company.activated_at is None
        )
        form = TransitionForm(
            request.POST if request.method == "POST" else None,
            spec=spec,
            attestation_required=attestation_required,
            initial={
                "declarant_name": company.declarant_name,
                "board_resolution_reference": company.board_resolution_reference,
            },
        )
        if request.method != "POST" or not form.is_valid():
            context = {
                **self.admin_site.each_context(request),
                "title": f"{spec['title']}: {company.name}",
                "subtitle": None,
                "opts": self.opts,
                "company": company,
                "form": form,
                "transition": spec,
                "intro": spec["intro"].format(name=company.name, acn=company.acn),
            }
            return render(request, "admin/companies/company/transition_form.html", context)
        kwargs = {}
        if "reason" in form.cleaned_data:
            kwargs["reason"] = form.cleaned_data["reason"]
        declaration = {
            key: form.cleaned_data[key]
            for key in ("declarant_name", "board_resolution_reference", "attest_officeholder")
            if key in form.cleaned_data
        }

        try:
            company = transition_company(company, spec["method"], actor=request.user, declaration=declaration, **kwargs)
        except APIException as exc:
            messages.error(request, str(exc.detail))
        else:
            messages.add_message(request, spec.get("level", messages.SUCCESS), spec["done"].format(name=company.name))
        return HttpResponseRedirect(change_url)
