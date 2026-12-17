export function wholeShares(value: string): bigint | null {
  return /^\d+$/.test(value) ? BigInt(value) : null;
}

export function boundedShares(value: string) {
  if (typeof value !== 'string' || !/^(0|[1-9]\d{0,77})$/.test(value)) return null;
  const shares = BigInt(value);
  return shares < 2n ** 256n ? shares : null;
}

export function validMemberHoldings(holdings: readonly { uuid: string; shares: string }[]) {
  return (
    Array.isArray(holdings) &&
    holdings.every(({ shares }) => wholeShares(shares) !== null) &&
    new Set(holdings.map(({ uuid }) => uuid)).size === holdings.length
  );
}
