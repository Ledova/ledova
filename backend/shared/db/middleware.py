from .aliases import clear_alias, select_operator
from .principal import give_the_role_back, reset_principal, take_the_app_role


class DatabaseIdentityMiddleware:

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        try:
            return self.get_response(request)
        finally:
            reset_principal()
            give_the_role_back()
            clear_alias()

    def process_view(self, request, view_func, view_args, view_kwargs):
        if getattr(request.resolver_match, "app_name", "") == "admin":
            select_operator()
            return None
        take_the_app_role()
        return None
