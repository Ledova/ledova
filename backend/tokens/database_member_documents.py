from shared.db.install import install_database_file
from tokens.database_mirror_guards import install_member_validation


def install(apps, schema_editor):
    install_member_validation(apps, schema_editor)
    install_database_file(__file__, schema_editor, table="tokens_registermemberdocument")
