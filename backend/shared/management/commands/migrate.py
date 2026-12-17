from django.core.management.base import CommandError
from django.core.management.commands.migrate import Command as DjangoMigrate
from django.db import connections
from django.db.migrations.loader import MigrationLoader

from shared.db import current_alias, use_migrate

OLDER_HISTORY = (
    "This database records {count} migration(s) from an older schema history that are not in this source. "
    "Ledova has no older-database adoption path: rebuild the database from the current migrations "
    "(docs/decisions.md#minimum-tests-and-fresh-migrations). "
    "Get the owner's explicit direction before resetting a live database."
)


class Command(DjangoMigrate):

    def handle(self, *args, **options):
        with use_migrate():
            loader = MigrationLoader(connections[current_alias()])
            older = set(loader.applied_migrations) - set(loader.disk_migrations)
            if older:
                raise CommandError(OLDER_HISTORY.format(count=len(older)))
            return super().handle(*args, **options)
