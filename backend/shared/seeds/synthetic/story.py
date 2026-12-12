import random
from dataclasses import replace
from datetime import timedelta
from typing import NamedTuple

from shared.seeds.demo import (
    DEMO_ACN,
    DEMO_COMPANY_NAME,
    DEMO_INVESTOR_EMAIL,
    DEMO_INVESTOR_NAME,
    DEMO_OWNER_EMAIL,
    DEMO_OWNER_NAME,
)
from shared.seeds.synthetic import identities, keys
from shared.seeds.synthetic.clock import Calendar
from shared.seeds.synthetic.plan import (
    DEFAULT_INVESTORS,
    MINIMUM_INVESTORS,
    SEED,
    CompanyPlan,
    Device,
    Person,
    Plan,
    StaffMember,
)

STAFF = (
    ("compliance", "helena.marsh", "Compliance officer", 198, None),
    ("operations", "grace.okafor", "Operations officer", 194, None),
    ("former", "daniel.burke", "Former operations officer", 199, 76),
)
STAFF_NAMES = (("Helena", "Marsh"), ("Grace", "Okafor"), ("Daniel", "Burke"))

SPECIAL_COHORTS = (
    ("unverified", 2),
    ("stalled", 3),
)
JOIN_RANGES = {
    "unverified": (2, 24),
    "stalled": (8, 120),
}
STALLED_STEPS = ("account-type", "user-profile", "review")
MINIMUM_JOIN_DAYS = {"suspended": 60, "terminated": 90}
STATUS_CHANGE_DAYS = {"suspended": 36, "terminated": 52}

COMPANY_STREETS = ("Gantry Way", "Foundry Lane", "Harbourview Parade", "Commerce Rise", "Innovation Walk")


class CompanySpec(NamedTuple):
    key: str
    name: str
    trading_name: str
    company_type: str
    industry: str
    description: str
    founded_year: int
    state: str
    owner_days: int
    active: bool


DEMO_COMPANY = CompanySpec(
    "demo-robotics",
    DEMO_COMPANY_NAME,
    "Demo Robotics",
    "pty",
    "Robotics",
    "Builds autonomous inspection robots for solar farms and electrical substations.",
    2021,
    "NSW",
    181,
    active=True,
)
COMPANY_SPECS = (
    CompanySpec(
        "wattlefield",
        "Wattlefield Energy Pty Ltd",
        "Wattlefield",
        "pty",
        "Renewable energy",
        "Develops community-scale solar and battery projects for regional towns.",
        2019,
        "VIC",
        152,
        active=True,
    ),
    CompanySpec(
        "coralgum",
        "Coralgum Medical Limited",
        "Coralgum",
        "unlisted",
        "Medical technology",
        "Makes point-of-care diagnostic devices for rural and remote clinics.",
        2020,
        "QLD",
        118,
        active=True,
    ),
    CompanySpec(
        "saltbush",
        "Saltbush Paddock Analytics Pty Ltd",
        "Saltbush Analytics",
        "pty",
        "Agricultural technology",
        "Soil-moisture sensing and irrigation scheduling software for broadacre farms.",
        2022,
        "SA",
        44,
        active=False,
    ),
    CompanySpec(
        "bilbyline",
        "Bilbyline Freight Pty Ltd",
        "Bilbyline",
        "pty",
        "Logistics",
        "Route-planning and load-matching software for regional freight carriers.",
        2023,
        "WA",
        16,
        active=False,
    ),
)


def build_plan(now, investors=DEFAULT_INVESTORS, seed=SEED):
    return Story(now, investors, seed).build()


class Story:
    def __init__(self, now, investors, seed):
        if investors < MINIMUM_INVESTORS:
            raise ValueError(f"Seed at least {MINIMUM_INVESTORS} investors so that every state is represented.")
        self.rng = random.Random(f"{seed}/people")
        self.calendar = Calendar(now)
        self.now = self.calendar.anchor
        self.ceiling = (self.now - timedelta(minutes=240)).replace(microsecond=0)
        self.investor_total = investors
        self.taken = {f"{first}.{last}".lower() for first, last in STAFF_NAMES}
        self.pairs = self._name_pairs()
        self.acns = {DEMO_ACN}

    def build(self):
        staff = self._staff()
        founder_tester, demo_company = self._founder(DEMO_COMPANY, tester=True)
        founders, companies = [], [demo_company]
        for spec in COMPANY_SPECS:
            founder, company = self._founder(spec)
            founders.append(founder)
            companies.append(company)
        investors = [self._investor(index, *spec) for index, spec in enumerate(self._cohorts(), start=1)]
        tester = self._investor_tester()
        people = sorted((*founders, *investors), key=lambda person: (person.joined_at, person.key))
        return Plan(
            now=self.now,
            staff=staff,
            people=tuple(people),
            testers=(founder_tester, tester),
            companies=tuple(companies),
        )

    def _name_pairs(self):
        pairs = [
            (first, last)
            for first in identities.FIRST_NAMES
            for last in identities.LAST_NAMES
            if (first, last) not in STAFF_NAMES
        ]
        self.rng.shuffle(pairs)
        return pairs

    def moment(self, days_ago, first_hour=8, last_hour=21):
        hour = self.rng.randint(first_hour, last_hour)
        return min(self.calendar.day(days_ago, hour, self.rng.randint(0, 59), self.rng.randint(0, 59)), self.ceiling)

    def after(self, moment, low, high):
        later = moment + timedelta(minutes=self.rng.uniform(low, high))
        return max(moment, min(later.replace(microsecond=0), self.ceiling))

    def before(self, moment, low, high):
        return (moment - timedelta(minutes=self.rng.uniform(low, high))).replace(microsecond=0)

    def _staff(self):
        members = []
        for key, handle, _, days, left in STAFF:
            joined = self.moment(days, 9, 11)
            left_at = self.moment(left, 16, 17) if left else None
            last_login = self.before(left_at, 30, 300) if left_at else self.before(self.now, 20, 600)
            members.append(
                StaffMember(
                    key=key,
                    email=f"{handle}@{identities.EMAIL_DOMAIN}",
                    joined_at=joined,
                    last_login=last_login,
                    left_at=left_at,
                )
            )
        return tuple(members)

    def _identity(self):
        first, last = self.pairs.pop()
        return f"{first} {last}", identities.email_for(first, last, self.taken)

    def _cohorts(self):
        specials = [
            (name, max(1, round(count * self.investor_total / DEFAULT_INVESTORS))) for name, count in SPECIAL_COHORTS
        ]
        completed = self.investor_total - sum(count for _, count in specials)
        slots = list(range(completed))
        self.rng.shuffle(slots)
        statuses = dict(zip(slots, STATUS_CHANGE_DAYS))
        entries = [(name, "pending") for name, count in specials for _ in range(count)]
        entries += [("completed", statuses.get(index, "pending")) for index in range(completed)]
        return entries

    def _join_days(self, cohort, status):
        if cohort == "completed":
            low, high = MINIMUM_JOIN_DAYS.get(status, 5), 179
        else:
            low, high = JOIN_RANGES[cohort]
        return low + int((high - low) * self.rng.random() ** 1.7)

    def _investor(self, index, cohort, status):
        key = f"investor-{index:02d}"
        full_name, email = self._identity()
        joined = self.moment(self._join_days(cohort, status), 6, 22)
        if cohort == "unverified":
            return Person(key=key, email=email, full_name=full_name, role="investor", joined_at=joined)
        step = STALLED_STEPS[index % len(STALLED_STEPS)] if cohort == "stalled" else None
        completed = None if cohort == "stalled" else self.after(joined, 18, 40)
        address = identities.home_address(self.rng) if completed else None
        status_changed = self.moment(STATUS_CHANGE_DAYS[status], 10, 16) if status in STATUS_CHANGE_DAYS else None
        person = Person(
            key=key,
            email=email,
            full_name=full_name,
            role="investor",
            joined_at=joined,
            email_verified_at=self.after(joined, 1, 4),
            signup_step=step,
            signup_completed_at=completed,
            address=address,
            account_status=status,
            status_changed_at=status_changed,
            last_login=self._last_login(completed, status_changed),
        )
        return self._finish(person)

    def _last_login(self, completed, status_changed=None):
        if completed is None:
            return None
        if status_changed:
            return self.before(status_changed, 60, 4320)
        if self.rng.random() < 0.78:
            moment = self.now - timedelta(hours=self.rng.uniform(0.3, 340))
        else:
            moment = self.now - timedelta(days=self.rng.uniform(14, 75))
        return max(moment.replace(microsecond=0), completed + timedelta(minutes=5))

    def _new_acn(self):
        while True:
            candidate = identities.acn(self.rng.randint(0, 999999))
            if candidate not in self.acns:
                self.acns.add(candidate)
                return candidate

    def _devices(self, key, start):
        if start is None or self.rng.random() > 0.55:
            return ()
        count = 2 if self.rng.random() < 0.15 else 1
        devices = []
        for number in range(count):
            registered = self.after(start, 5, 30) if number == 0 else self.after(start, 4320, 60000)
            last_used = self.after(registered, 600, 20000)
            devices.append(
                Device(
                    token=keys.device_token(key, number),
                    device_type="ios" if self.rng.random() < 0.6 else "android",
                    registered_at=registered,
                    last_used_at=max(last_used, registered),
                )
            )
        return tuple(devices)

    def _finish(self, person):
        return replace(person, devices=self._devices(person.key, person.signup_completed_at))

    def _company(self, spec, owner_key, registered, acn):
        ready = self.after(registered, 1440, 7200)
        activated = self.after(ready, 180, 2880) + timedelta(seconds=5) if spec.active else None
        suburb, _, postcode = self.rng.choice(
            [entry for entry in identities.SUBURBS if entry[1] == spec.state] or identities.SUBURBS
        )
        area = identities.AREA_CODES[spec.state]
        street = f"Level {self.rng.randint(1, 9)}, {self.rng.randint(10, 240)} {self.rng.choice(COMPANY_STREETS)}"
        return CompanyPlan(
            key=spec.key,
            name=spec.name,
            trading_name=spec.trading_name,
            company_type=spec.company_type,
            acn=acn,
            abn=identities.abn_for(acn),
            industry=spec.industry,
            description=spec.description,
            founded_year=spec.founded_year,
            phone=f"+61 {area} {self.rng.choice(('5550', '7010'))} {self.rng.randint(0, 9999):04d}",
            address_line_1=street,
            address_line_2="",
            city=suburb,
            state=spec.state,
            postcode=postcode,
            owner=owner_key,
            registered_at=registered,
            activated_at=activated,
            existing=spec.key == DEMO_COMPANY.key,
        )

    def _founder(self, spec, tester=False):
        if tester:
            key, full_name, email = "tester-founder", DEMO_OWNER_NAME, DEMO_OWNER_EMAIL
        else:
            key = f"founder-{spec.key}"
            full_name, email = self._identity()
        joined = self.moment(spec.owner_days, 8, 18)
        completed = self.after(joined, 20, 45)
        address = identities.home_address(self.rng)
        acn = DEMO_ACN if tester else self._new_acn()
        company = self._company(spec, key, self.after(joined, 12, 30), acn)
        person = Person(
            key=key,
            email=email,
            full_name=full_name,
            role="company",
            joined_at=joined,
            email_verified_at=self.after(joined, 1, 3),
            signup_completed_at=completed,
            address=address,
            last_login=self._last_login(completed),
        )
        return self._finish(person), company

    def _investor_tester(self):
        joined = self.moment(176, 19, 20)
        person = Person(
            key="tester-investor",
            email=DEMO_INVESTOR_EMAIL,
            full_name=DEMO_INVESTOR_NAME,
            role="investor",
            joined_at=joined,
            email_verified_at=self.after(joined, 1, 2),
            signup_completed_at=self.after(joined, 18, 24),
            address="27 Wattlebird Crescent, Lyrebird Downs NSW 2577",
            last_login=self.before(self.now, 120, 150),
        )
        return self._finish(person)
