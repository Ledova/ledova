from django.contrib import admin
from django.shortcuts import get_object_or_404
from django.urls import reverse
from django.utils.html import format_html

from shared.utils.admin_files import admin_file_path
from shared.utils.admin_readonly import ReadOnlyAdmin
from tokens.models import RegisterCorrection


@admin.register(RegisterCorrection)
class RegisterCorrectionAdmin(ReadOnlyAdmin, admin.ModelAdmin):
    list_display = ["uuid", "company", "authority", "status", "created_at"]
    list_filter = ["authority", "status"]
    readonly_fields = [field.name for field in RegisterCorrection._meta.fields if field.name != "file"] + [
        "evidence_link",
    ]
    exclude = ["file"]

    def get_urls(self):
        return [
            admin_file_path(self, "<uuid:uuid>/evidence/", "tokens_registercorrection_evidence", self.resolve_evidence),
        ] + super().get_urls()

    def resolve_evidence(self, request, uuid):
        proposal = get_object_or_404(self.get_queryset(request), pk=uuid)
        return proposal, proposal.file, proposal.evidence_snapshot["mime_type"]

    @admin.display(description="Retained authority evidence")
    def evidence_link(self, obj):
        return format_html(
            '<a href="{}">Open retained document</a>',
            reverse("admin:tokens_registercorrection_evidence", args=[obj.pk]),
        )
