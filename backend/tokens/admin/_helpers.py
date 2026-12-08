from django.utils.html import format_html

BADGE_STYLE = "padding: 3px 8px; border-radius: 3px; font-size: 11px;"


def _colors(color):
    return color if isinstance(color, tuple) else (color, "white")


def _badge(color, label):
    background, text = _colors(color)
    return format_html(
        '<span style="background-color: {}; color: {}; {}">{}</span>', background, text, BADGE_STYLE, label
    )


def status_badge(colors):

    def badge(_admin, obj):
        return _badge(colors.get(obj.status, "#777777"), obj.get_status_display())

    badge.short_description = "Status"
    badge.admin_order_field = "status"
    return badge
