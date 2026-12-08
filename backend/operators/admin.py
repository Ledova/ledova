from django.contrib import admin
from django.core.exceptions import PermissionDenied
from django.shortcuts import render
from django.urls import reverse

from operators.models import Operator
from operators.services import (
    REGISTRANT_NOTE,
    configuration_health,
    registrants,
    worklist,
)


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
            "worklist": worklist(),
            "health": configuration_health(),
            "registrants": registrants(),
            "registrant_note": REGISTRANT_NOTE,
        }
        return render(request, "admin/operators/operator/console.html", context)

    def has_add_permission(self, request):
        return super().has_add_permission(request) and not Operator.objects.exists()

    def has_delete_permission(self, request, obj=None):
        return False
