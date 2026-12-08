from decimal import Decimal

from web3 import Web3

from integrations.base_chain import get_base_chain_client
from shared.constants import BLOCKCHAIN_BASE
from shared.seeds.synthetic.chain.classes import ChainStepFailed
from shared.seeds.synthetic.chain.guard import operator_address
from wallets.constants import WALLET_VERIFICATION_STATUS_VERIFIED
from wallets.models import Holding

WEI = Decimal(10) ** 18
BALANCE_METHODS = ("hardhat_setBalance", "anvil_setBalance")
NOT_FUNDED = "The node accepted neither {methods} for {address}, so the hourly wallet sync would replace its balance."


def _set_balance(provider, address, wei):
    for method in BALANCE_METHODS:
        if "error" not in provider.make_request(method, [address, hex(wei)]):
            return True
    return False


def fund_wallets():
    provider = get_base_chain_client().w3.provider
    operator = operator_address().lower()
    funded = 0
    holdings = Holding.objects.filter(
        wallet__chain=BLOCKCHAIN_BASE,
        wallet__verification_status=WALLET_VERIFICATION_STATUS_VERIFIED,
        asset__symbol="ETH",
    ).select_related("wallet")
    for holding in holdings.order_by("wallet__address"):
        address = Web3.to_checksum_address(holding.wallet.address)
        if address.lower() == operator:
            continue
        if not _set_balance(provider, address, int(holding.quantity * WEI)):
            raise ChainStepFailed(NOT_FUNDED.format(methods=" nor ".join(BALANCE_METHODS), address=address))
        funded += 1
    return funded
