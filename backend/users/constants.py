SOURCE_OF_FUNDS_CHOICES = [
    ("employment_income", "Employment income"),
    ("savings", "Savings"),
    ("investment_income", "Investment income"),
    ("sale_of_assets", "Sale of assets"),
    ("inheritance", "Inheritance"),
    ("gift", "Gift"),
    ("other", "Other"),
]

INTENDED_USE_CHOICES = [
    ("long_term_investment", "Long-term investment"),
    ("trading_crypto", "Trading crypto currencies"),
    ("savings", "Savings"),
    ("other", "Other"),
]

USER_ACCOUNT_TYPE_INDIVIDUAL = "individual"

USER_ACCOUNT_TYPE_CHOICES = [
    (USER_ACCOUNT_TYPE_INDIVIDUAL, "Individual"),
]

ACCOUNT_STATUS_PENDING = "pending"
ACCOUNT_STATUS_ACTIVE = "active"
ACCOUNT_STATUS_REJECTED = "rejected"
ACCOUNT_STATUS_SUSPENDED = "suspended"
ACCOUNT_STATUS_TERMINATED = "terminated"

ACCOUNT_STATUS_CHOICES = [
    (ACCOUNT_STATUS_PENDING, "Pending"),
    (ACCOUNT_STATUS_ACTIVE, "Active"),
    (ACCOUNT_STATUS_REJECTED, "Rejected"),
    (ACCOUNT_STATUS_SUSPENDED, "Suspended"),
    (ACCOUNT_STATUS_TERMINATED, "Terminated"),
]
