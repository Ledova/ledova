from shared.db.install import guard_file

install = guard_file("authentication", "terms", table="authentication_termsacceptance")
