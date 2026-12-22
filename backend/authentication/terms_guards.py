from shared.database_setup import AUTHENTICATION_TERMS
from shared.db.install import install_guards


def install(apps, schema_editor):
    install_guards(schema_editor, AUTHENTICATION_TERMS)
