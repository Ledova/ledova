from django.contrib import admin

from shared.utils.admin_readonly import NoChangeAdmin
from tokens.models import ShareToken


@admin.register(ShareToken)
class ShareTokenAdmin(NoChangeAdmin, admin.ModelAdmin):
    list_display = ["name", "symbol", "company", "token_type", "created_at"]
    list_filter = ["token_type", "is_transferable", "is_divisible"]
    search_fields = ["name", "symbol", "company__name"]
    readonly_fields = [field.name for field in ShareToken._meta.fields]
    ordering = ["-created_at"]
    fieldsets = [
        ("Token Information", {"fields": ["uuid", "company", "name", "symbol", "token_type"]}),
        ("Token Configuration", {"fields": ["decimals", "is_transferable", "is_divisible"]}),
        ("Timestamps", {"fields": ["created_at", "updated_at"], "classes": ["collapse"]}),
    ]
