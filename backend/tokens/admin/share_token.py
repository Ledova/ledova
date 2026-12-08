from django.contrib import admin

from tokens.models import ShareToken


@admin.register(ShareToken)
class ShareTokenAdmin(admin.ModelAdmin):
    list_display = ["name", "symbol", "company", "token_type", "total_supply", "created_at"]
    list_filter = ["token_type", "is_transferable", "is_divisible"]
    search_fields = ["name", "symbol", "company__name"]
    readonly_fields = ["uuid", "created_at", "updated_at"]
    ordering = ["-created_at"]
    fieldsets = [
        ("Token Information", {"fields": ["uuid", "company", "name", "symbol", "token_type"]}),
        ("Token Configuration", {"fields": ["total_supply", "decimals", "is_transferable", "is_divisible"]}),
        ("Timestamps", {"fields": ["created_at", "updated_at"], "classes": ["collapse"]}),
    ]

    def get_readonly_fields(self, request, obj=None):
        readonly = list(super().get_readonly_fields(request, obj))
        if obj:
            readonly.extend(["name", "symbol", "token_type"])
        return readonly

    def has_delete_permission(self, request, obj=None):
        return False
