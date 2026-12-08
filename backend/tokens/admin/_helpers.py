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


def active_badge(_admin, obj):
    return _badge("#28a745" if obj.is_active else "#dc3545", "Active" if obj.is_active else "Inactive")


active_badge.short_description = "Status"


def short_hex(value, head=10, tail=6):
    return f"{value[:head]}...{value[-tail:]}" if value else "-"


def hex_column(field, description, tail=6):

    def column(_admin, obj):
        return short_hex(getattr(obj, field), tail=tail)

    column.short_description = description
    return column
