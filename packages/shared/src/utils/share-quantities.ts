export function wholeShares(value: string): bigint | null {
  return /^\d+$/.test(value) ? BigInt(value) : null;
}

export function validMemberHoldings(holdings: readonly { uuid: string; shares: string }[]) {
  return (
    Array.isArray(holdings) &&
    holdings.every(({ shares }) => wholeShares(shares) !== null) &&
    new Set(holdings.map(({ uuid }) => uuid)).size === holdings.length
  );
}
