from django.db import connections

from .aliases import current_alias


def scalar(sql, params=()):
    with connections[current_alias()].cursor() as cursor:
        cursor.execute(sql, params)
        return cursor.fetchone()[0]
