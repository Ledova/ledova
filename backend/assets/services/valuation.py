import logging
from datetime import datetime
from decimal import Decimal
from typing import Optional, Tuple

from assets.models import AssetSnapshot
from assets.services.exchange_rate import ExchangeRateService

logger = logging.getLogger(__name__)

CENT = Decimal("0.01")


def aud_value(amount: Decimal, usd_price: Optional[Decimal]) -> Optional[Decimal]:
    rate = ExchangeRateService.get_rate("USD", "AUD")
    if usd_price is None or rate is None or rate <= 0:
        return None
    return (abs(amount) * usd_price * rate).quantize(CENT)


def transaction_values(asset, amount: Decimal, at: Optional[datetime]) -> Tuple[Optional[Decimal], Optional[Decimal]]:
    try:
        price = AssetSnapshot.objects.filter(asset=asset).get_price_at_timestamp(at) if at else None
        usd = (abs(amount) * price).quantize(CENT) if price is not None else None
        return usd, aud_value(amount, price)
    except Exception as e:
        logger.warning(f"Failed to calculate market value for {asset.symbol}: {e}")
        return None, None
