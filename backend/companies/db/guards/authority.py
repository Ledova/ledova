from pathlib import Path

from shared.db.install import database_file_installer

SQL = Path(__file__).with_suffix(".sql").read_text()
install = database_file_installer(__file__)
