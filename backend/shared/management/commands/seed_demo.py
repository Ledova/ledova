import logging
import os
import secrets
import time

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import make_password
from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone

from companies.models import Company, CompanyStatus, CompanyType
from operators.models import Operator
from shared.db import atomic, use_migrate
from shared.seeds.demo import (
    DEMO_ACN,
    DEMO_ADMIN_EMAIL,
    DEMO_COMPANY_NAME,
    DEMO_INVESTOR_EMAIL,
    DEMO_INVESTOR_NAME,
    DEMO_OWNER_EMAIL,
    DEMO_OWNER_NAME,
    DEMO_PASSWORD_ENV_VAR,
    DEMO_TOKEN_NAME,
    DEMO_TOKEN_SYMBOL,
)
from shared.seeds.synthetic.authority import historical_owner_appointment
from shared.seeds.synthetic.identities import EMAIL_DOMAIN
from shared.seeds.synthetic.layer import PARTIAL, seed_population, summary
from shared.seeds.synthetic.plan import DEFAULT_INVESTORS, MINIMUM_INVESTORS
from shared.seeds.synthetic.story import STAFF
from tokens.models import ShareToken
from users.models import UserProfile
from users.models.user_account import AccountRole
from users.services.setup import ensure_defaults

User = get_user_model()


class Command(BaseCommand):
    help = (
        "Seed a browser-ready local demo: the operator row, a superuser, an active company administered by "
        "its founder, with a share class, and an investor. "
        "The first run also adds six months of synthetic history: staff, investors, companies and devices."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--password",
            default=None,
            help=(
                f"Password for every seeded account. Falls back to ${DEMO_PASSWORD_ENV_VAR}, "
                "then to a generated one that is printed below."
            ),
        )
        parser.add_argument(
            "--force",
            action="store_true",
            help="Seed even when DEBUG is off. This creates accounts with a known password.",
        )
        parser.add_argument(
            "--investors",
            type=int,
            default=DEFAULT_INVESTORS,
            help=(
                f"How many synthetic investors the first run creates, at least {MINIMUM_INVESTORS}. "
                "Ignored once the synthetic population exists."
            ),
        )

    def handle(self, *args, **options):
        if not settings.DEBUG and not options["force"]:
            raise CommandError(
                "Refusing to seed: DEBUG is off. This command creates accounts with a known password. "
                "Re-run with --force only against a throwaway database."
            )
        if options["investors"] < MINIMUM_INVESTORS:
            raise CommandError(f"Seed at least {MINIMUM_INVESTORS} investors so that every state is represented.")

        password = options["password"] or os.environ.get(DEMO_PASSWORD_ENV_VAR) or secrets.token_urlsafe(12)
        self.created = 0

        with use_migrate(), atomic():
            company, token = self._seed_testers(password)
        historical_owner_appointment(company)

        started = time.monotonic()
        disabled = logging.root.manager.disable
        logging.disable(max(disabled, logging.INFO))
        try:
            with use_migrate():
                outcome = seed_population(timezone.now(), options["investors"])
            elapsed = time.monotonic() - started
        finally:
            logging.disable(disabled)
        User.objects.filter(email__endswith=f"@{EMAIL_DOMAIN}").update(password=make_password(password))

        if options["verbosity"] >= 1:
            self.stdout.write(self.style.SUCCESS(f"Seed complete: {self.created} created."))
            self._report_population(outcome, elapsed)
            self._report(password, company, token)

    def _seed_testers(self, password):
        self._seed_operator()
        self._seed_user(DEMO_ADMIN_EMAIL, password, superuser=True)

        owner = self._seed_user(DEMO_OWNER_EMAIL, password)
        self._prepare_account(owner, DEMO_OWNER_NAME, AccountRole.COMPANY)
        company = self._seed_company(owner)
        token = self._seed_share_token(company)

        investor = self._seed_user(DEMO_INVESTOR_EMAIL, password)
        self._prepare_account(investor, DEMO_INVESTOR_NAME, AccountRole.INVESTOR)
        return company, token

    def _track(self, created):
        if created:
            self.created += 1
        return created

    def _seed_operator(self):
        self._track(not Operator.objects.exists())
        return Operator.get()

    def _seed_user(self, email, password, superuser=False):
        user = User.objects.filter(email=email).first()
        if user is None:
            factory = User.objects.create_superuser if superuser else User.objects.create_user
            user = factory(email=email, password=password, is_active=True, is_email_verified=True)
            self._track(True)
            return user

        user.set_password(password)
        user.is_active = True
        user.is_email_verified = True
        user.save(update_fields=["password", "is_active", "is_email_verified"])
        return user

    def _prepare_account(self, user, full_name, role):
        profile, account, _ = ensure_defaults(user)

        UserProfile.objects.filter(pk=profile.pk).update(
            full_name=full_name,
            is_signup_completed=True,
            terms_and_conditions=True,
        )
        account.role = role
        account.save(update_fields=["role"])
        return account

    def _seed_company(self, owner):
        matches = list(Company.objects.filter(acn=DEMO_ACN)[:2])
        if len(matches) > 1:
            raise CommandError("Multiple companies use the demo ACN. Resolve the synthetic setup before seeding.")
        existing = matches[0] if matches else None
        if existing is not None and existing.owner_id != owner.id:
            raise CommandError(
                f"ACN {DEMO_ACN} already belongs to '{existing.name}', owned by someone other than "
                f"{owner.email}. Change DEMO_ACN in shared/seeds/demo.py or remove that company."
            )

        created = existing is None
        company = existing or Company.objects.create(
            acn=DEMO_ACN,
            owner=owner,
            name=DEMO_COMPANY_NAME,
            company_type=CompanyType.PROPRIETARY,
            status=CompanyStatus.ACTIVE,
        )
        self._track(created)
        if not created:
            company.status = CompanyStatus.ACTIVE
            company.save(update_fields=["status"])
        return company

    def _seed_share_token(self, company):
        token, created = ShareToken.objects.get_or_create(
            company=company,
            symbol=DEMO_TOKEN_SYMBOL,
            defaults={
                "name": DEMO_TOKEN_NAME,
            },
        )
        self._track(created)
        return token

    def _report_population(self, outcome, elapsed):
        if outcome.state == PARTIAL:
            self.stdout.write(
                self.style.WARNING(
                    "A previous run stopped part-way through the synthetic population, so nothing was added. "
                    "Start over with make dev-clean, make dev-up and make dev-seed."
                )
            )
            return
        if outcome.plan is None:
            self.stdout.write(
                "Synthetic population already present; nothing added. "
                "To start over, run make dev-clean, then make dev-up and make dev-seed."
            )
            return
        counts = summary(outcome.plan)
        companies = ", ".join(f"{count} {status.replace('_', ' ')}" for status, count in counts["companies"].items())
        lines = [
            f"Synthetic population added in {elapsed:.1f}s, six months of history:",
            f"  investors   {counts['investors']}: {counts['pending']} signed up, {counts['suspended']} "
            f"suspended, {counts['terminated']} terminated, {counts['unfinished']} not finished signing up",
            f"  companies   {sum(counts['companies'].values())} ({companies}), {counts['owners']} synthetic owners",
            f"  staff       {counts['staff']} (one deactivated)",
            f"  devices     {counts['devices']} inactive push registrations",
        ]
        self.stdout.write("\n".join(lines))

    def _report(self, password, company, token):
        staff = ", ".join(
            f"{handle}@{EMAIL_DOMAIN} ({title.lower()})" for _, handle, title, _, left in STAFF if not left
        )
        lines = [
            "",
            "  Dashboard   http://localhost:5174",
            "  Admin       http://localhost:8000/admin",
            "",
            f"  superuser   {DEMO_ADMIN_EMAIL}",
            f"  company     {DEMO_OWNER_EMAIL}    owns {company.name} ({company.get_status_display()}), "
            f"with share class {token.symbol}",
            f"  investor    {DEMO_INVESTOR_EMAIL}",
            f"  staff       {staff}",
            f"  password    {password}",
            "  Every seeded account, the synthetic staff and people included, uses that password.",
            "",
        ]
        self.stdout.write("\n".join(lines))
