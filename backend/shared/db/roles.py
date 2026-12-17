from django.conf import settings


def quoted_roles(cursor, literals=(), identifiers=()):
    selected = ["quote_literal(%s)" for _ in literals] + ["quote_ident(%s)" for _ in identifiers]
    cursor.execute(
        f"SELECT {', '.join(selected)}",
        [settings.RLS_ROLES[name] for name in (*literals, *identifiers)],
    )
    return cursor.fetchone()
