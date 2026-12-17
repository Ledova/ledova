from shared.db.install import database_file_installer

TABLE = "companies_companyactivation"
install = database_file_installer(__file__, table=TABLE, require_table=True)
