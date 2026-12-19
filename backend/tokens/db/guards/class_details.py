from shared.db.install import install_database_file
from tokens.db.guards.class_lifecycle import install as install_lifecycle


def install(apps, schema_editor):
    if install_database_file(__file__, schema_editor, table="tokens_classdetailsrevision", require_table=True):
        install_lifecycle(apps, schema_editor)
