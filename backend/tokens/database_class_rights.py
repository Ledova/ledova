from shared.db.install import install_database_file


def install(apps, schema_editor):
    install_database_file(__file__, schema_editor, table="tokens_classrightsrevision")
