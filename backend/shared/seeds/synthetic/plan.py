import random
from dataclasses import dataclass
from datetime import datetime

SEED = 846
DEFAULT_INVESTORS = 60
MINIMUM_INVESTORS = 20


def stream(name, seed=SEED):
    return random.Random(f"{seed}/{name}")


@dataclass(frozen=True)
class StaffMember:
    key: str
    email: str
    title: str
    joined_at: datetime
    last_login: datetime
    left_at: datetime | None = None


@dataclass(frozen=True)
class Financial:
    occupation: str
    source_of_funds: tuple
    intended_use: str
    at: datetime
    source_other: str = ""
    intended_other: str = ""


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
    cohort: str
    email_verified_at: datetime | None = None
    signup_step: str | None = None
    signup_completed_at: datetime | None = None
    address: str | None = None
    financial: Financial | None = None
    account_status: str = "pending"
    status_changed_at: datetime | None = None
    last_login: datetime | None = None
    devices: tuple = ()
    existing: bool = False

    @property
    def profiled(self):
        return self.signup_step in (None, "financial-profile")


@dataclass(frozen=True)
class Step:
    method: str
    at: datetime
    reason: str = ""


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
    steps: tuple = ()
    existing: bool = False

    @property
    def status(self):
        return STEP_STATUS[self.steps[-1].method] if self.steps else "draft"


STEP_STATUS = {"activate": "active"}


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
