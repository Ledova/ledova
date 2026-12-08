from procrastinate import RetryStrategy

from ledova_backend.procrastinate_app import app
from tokens.services.former_holders import (
    purge_imported_former_members,
    purge_member_cessations,
    purge_member_particulars,
    purge_register_exports,
)


@app.periodic(cron="40 3 * * *")
@app.task(retry=RetryStrategy(max_attempts=3, wait=600))
def purge_former_members_past_the_clock(timestamp: int = 0):
    return {
        "imported_removed": purge_imported_former_members(),
        "particulars_removed": purge_member_particulars(),
        "ledger_removed": purge_member_cessations(),
        "exports_removed": purge_register_exports(),
    }
