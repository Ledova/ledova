from django.contrib import admin

from users.models.financial_profile import FinancialProfile


class RetainedAnswers:
    readonly_fields = ("uuid", "created_at", "updated_at")

    def has_add_permission(self, request, obj=None):
        return False

    def has_change_permission(self, request, obj=None):
        return False


class FinancialProfileInline(RetainedAnswers, admin.StackedInline):
    model = FinancialProfile
    extra = 0
    can_delete = False


@admin.register(FinancialProfile)
class FinancialProfileAdmin(RetainedAnswers, admin.ModelAdmin):
    list_display = ("uuid", "user_profile", "occupation", "intended_use", "created_at", "updated_at")
    list_filter = ("intended_use", "created_at")
    search_fields = ("user_profile__user__email", "user_profile__full_name", "occupation")
    list_select_related = ("user_profile__user",)
