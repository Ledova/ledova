from django.core.management.base import CommandError
from django.core.management.commands.migrate import Command as DjangoMigrate
from django.db import DEFAULT_DB_ALIAS, connections
from django.db.migrations.loader import MigrationLoader

from shared.db import use_migrate

PROJECT_APPS = frozenset({"authentication", "companies", "integrations", "operators", "shared", "tokens", "users"})
OLDER_HISTORY = (
    "This database records {count} migration(s) from an older schema history that are not in this source. "
    "Ledova has no older-database adoption path: rebuild the database from the current migrations "
    "(docs/decisions.md#tests-within-a-ci-time-budget-and-fresh-migrations). "
    "Get the owner's explicit direction before resetting a live database."
)


class Command(DjangoMigrate):

    def handle(self, *args, **options):
        with use_migrate():
            connection = connections[options.get("database") or DEFAULT_DB_ALIAS]
            loader = MigrationLoader(connection)
            older = {
                migration
                for migration in set(loader.applied_migrations) - set(loader.disk_migrations)
                if migration[0] in PROJECT_APPS
            }
            if older:
                raise CommandError(OLDER_HISTORY.format(count=len(older)))
            return super().handle(*args, **options)
