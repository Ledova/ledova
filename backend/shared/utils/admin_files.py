from django.urls import path

from shared.utils.admin_actions import require_permission
from shared.views import stream_stored_file


def admin_file_path(model_admin, route, name, resolve):
    def view(request, *args, **kwargs):
        require_permission(model_admin, request, "has_view_permission")
        instance, *stream_arguments = resolve(request, *args, **kwargs)
        require_permission(model_admin, request, "has_view_permission", instance)
        return stream_stored_file(*stream_arguments)

    return path(route, model_admin.admin_site.admin_view(view), name=name)
