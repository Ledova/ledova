from django.contrib import admin
from django.core.exceptions import PermissionDenied
from django.shortcuts import render
from django.urls import reverse

from companies.models import Company
from operators.models import Operator


@admin.register(Operator)
class OperatorAdmin(admin.ModelAdmin):

    readonly_fields = ["created_at", "updated_at"]
    fieldsets = [
        ("Identity", {"fields": ["name", "legal_name", "abn", "contact_email", "website"]}),
        ("Timestamps", {"fields": ["created_at", "updated_at"], "classes": ["collapse"]}),
    ]

    def changelist_view(self, request, extra_context=None):
        if not self.has_view_or_change_permission(request):
            raise PermissionDenied
        operator = Operator.get()
        context = {
            **self.admin_site.each_context(request),
            **(extra_context or {}),
            "title": "Operator console",
            "opts": self.model._meta,
            "configuration_url": reverse("admin:operators_operator_change", args=[operator.pk]),
            "missing_fields": [
                field for field in ("name", "legal_name", "abn", "contact_email") if not getattr(operator, field)
            ],
            "companies": Company.objects.active().only("name", "trading_name", "acn").order_by("name"),
        }
        return render(request, "admin/operators/operator/console.html", context)

    def has_add_permission(self, request):
        return super().has_add_permission(request) and not Operator.objects.exists()

    def has_delete_permission(self, request, obj=None):
        return False
