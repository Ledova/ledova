from dataclasses import dataclass
from datetime import datetime

SEED = 846
DEFAULT_INVESTORS = 60
MINIMUM_INVESTORS = 20


@dataclass(frozen=True)
class StaffMember:
    key: str
    email: str
    joined_at: datetime
    last_login: datetime
    left_at: datetime | None = None


@dataclass(frozen=True)
class Device:
    token: str
    device_type: str
    registered_at: datetime
    last_used_at: datetime


@dataclass(frozen=True)
class Person:
    key: str
    email: str
    full_name: str
    role: str
    joined_at: datetime
    email_verified_at: datetime | None = None
    signup_step: str | None = None
    signup_completed_at: datetime | None = None
    address: str | None = None
    account_status: str = "pending"
    status_changed_at: datetime | None = None
    last_login: datetime | None = None
    devices: tuple = ()


@dataclass(frozen=True)
class CompanyPlan:
    key: str
    name: str
    trading_name: str
    company_type: str
    acn: str
    abn: str
    industry: str
    description: str
    founded_year: int
    phone: str
    address_line_1: str
    address_line_2: str
    city: str
    state: str
    postcode: str
    owner: str
    registered_at: datetime
    activated_at: datetime | None = None
    existing: bool = False

    @property
    def status(self):
        return "active" if self.activated_at else "draft"


@dataclass(frozen=True)
class Plan:
    now: datetime
    staff: tuple
    people: tuple
    testers: tuple
    companies: tuple

    def everyone(self):
        return (*self.testers, *self.people)

    def person(self, key):
        return next(person for person in self.everyone() if person.key == key)

    def staff_member(self, key):
        return next(member for member in self.staff if member.key == key)
