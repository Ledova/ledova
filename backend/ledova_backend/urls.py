from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from rest_framework.routers import DefaultRouter

from authentication import views as auth_views
from users import views as user_views

admin.site.site_header = "Ledova CRM"
admin.site.site_title = "Ledova Admin Portal"
admin.site.index_title = "Welcome to Ledova Client Management"

router = DefaultRouter()
router.register(r"", auth_views.AuthViewSet, basename="auth")
router.register(r"user-profiles", user_views.UserProfileViewSet, basename="user-profiles")
router.register(r"user-preferences", user_views.UserPreferencesViewSet, basename="user-preferences")
router.register(r"financial-profiles", user_views.FinancialProfileViewSet, basename="financial-profiles")
router.register(r"user-accounts", user_views.UserAccountViewSet, basename="user-accounts")
router.register(r"device-tokens", user_views.DeviceTokenViewSet, basename="device-tokens")
router.register(r"notifications", user_views.NotificationViewSet, basename="notifications")

urlpatterns = [
    path("api/operator/", include("operators.urls", namespace="operators")),
    path("api/v1/companies/", include("companies.urls", namespace="companies")),
    path("api/v1/company-authority/", include("companies.urls_authority", namespace="company-authority")),
    path("api/v1/tokens/", include("tokens.urls", namespace="tokens")),
    path("api/", include(router.urls)),
    path("admin/", admin.site.urls),
    path("api-auth/", include("rest_framework.urls", namespace="rest_framework")),
]

urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
