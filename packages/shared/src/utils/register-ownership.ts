import { PAGE_SIZE } from '../constants/api';
import type {
  ClassOwnershipHolders,
  CompanyOwnershipSummary,
  TokenHoldersResponse,
} from '../types/domain/company-token';
import { formatShareCount } from './formatting';

const WHOLE = /^(0|[1-9][0-9]*)$/;

export const wholeQuantity = (value: string | null): value is string => value !== null && WHOLE.test(value);
export const ownershipCount = (value: number | null): value is number =>
  value !== null && Number.isSafeInteger(value) && value >= 0;

export function classFacts(
  register: Pick<TokenHoldersResponse, 'token' | 'initialized' | 'totalHolders'>,
  canContinue: boolean,
) {
  const holders = register.totalHolders;
  return [
    register.token.symbol,
    register.initialized
      ? `${formatShareCount(String(holders))} current ${holders === 1 ? 'shareholder' : 'shareholders'}`
      : canContinue
        ? 'Continue setup'
        : 'Setup incomplete',
  ].join(' · ');
}

export function ownershipSummary(registers: TokenHoldersResponse[]) {
  const classes = new Set<string>();
  const members = new Set<string>();
  let issued = 0n;
  let unopened = 0;
  for (const register of registers) {
    if (classes.has(register.token.uuid)) throw new Error('A share class was counted more than once.');
    classes.add(register.token.uuid);
    if (!register.initialized) {
      if (register.issuedSupply !== null || register.holders.length || register.totalHolders !== 0)
        throw new Error('The unopened register returned recorded ownership.');
      unopened += 1;
      continue;
    }
    if (register.issuedSupply === null || !/^\d+$/.test(register.issuedSupply))
      throw new Error('The register did not identify its issued shares.');
    const supply = BigInt(register.issuedSupply);
    const holders = new Set<string>();
    let holdings = 0n;
    for (const holder of register.holders) {
      if (
        !holder.member ||
        holders.has(holder.member) ||
        !/^\d+$/.test(holder.balance) ||
        BigInt(holder.balance) <= 0n ||
        !Number.isFinite(holder.percentage) ||
        holder.percentage < 0 ||
        holder.percentage > 100
      )
        throw new Error('The register did not identify complete current holdings.');
      holders.add(holder.member);
      members.add(holder.member);
      holdings += BigInt(holder.balance);
    }
    if (holdings !== supply || register.totalHolders !== holders.size)
      throw new Error('Issued shares and current holdings do not agree.');
    issued += supply;
  }
  return {
    issued: unopened ? null : issued.toString(),
    shareholders: unopened ? null : members.size,
    classes: classes.size,
    unopened,
  };
}

export function checkOverview(data: CompanyOwnershipSummary, company: string, expected: string[]) {
  if (
    data.company !== company ||
    data.classes.length !== expected.length ||
    new Set(data.classes.map(({ uuid }) => uuid)).size !== expected.length ||
    data.classes.some((item) => !expected.includes(item.uuid))
  )
    throw new Error('Ownership did not identify every class for this company.');
  for (const row of data.classes) {
    if (
      row.initialized &&
      (!wholeQuantity(row.issuedSupply) || !ownershipCount(row.totalHolders) || !ownershipCount(row.sequence))
    )
      throw new Error('Ownership did not identify complete class quantities.');
  }
  if (data.complete) {
    if (
      data.classes.some(({ initialized }) => !initialized) ||
      !wholeQuantity(data.issuedSupply) ||
      !ownershipCount(data.totalHolders) ||
      data.classes.reduce((total, row) => total + BigInt(row.issuedSupply!), 0n) !== BigInt(data.issuedSupply)
    )
      throw new Error('Ownership totals do not agree with the recorded classes.');
  } else if (
    data.issuedSupply !== null ||
    data.totalHolders !== null ||
    data.classes.every(({ initialized }) => initialized)
  )
    throw new Error('Ownership totals are not complete.');
  return data;
}

export function checkHolders(
  data: ClassOwnershipHolders,
  token: CompanyOwnershipSummary['classes'][number],
  page: number,
) {
  if (
    data.token !== token.uuid ||
    data.sequence !== token.sequence ||
    data.issuedSupply !== token.issuedSupply ||
    !wholeQuantity(data.issuedSupply) ||
    !ownershipCount(data.count) ||
    data.count !== token.totalHolders ||
    !Number.isSafeInteger(page) ||
    page < 1
  )
    throw new Error('Shareholder quantities do not match this ownership snapshot.');
  const pages = Math.max(1, Math.ceil(data.count / PAGE_SIZE));
  if (
    page > pages ||
    data.results.length !== Math.min(PAGE_SIZE, data.count - (page - 1) * PAGE_SIZE) ||
    new Set(data.results.map(({ member }) => member)).size !== data.results.length ||
    data.results.some(({ balance }) => !wholeQuantity(balance) || balance === '0')
  )
    throw new Error('Shareholder quantities do not match this ownership snapshot.');
  const holdings = data.results.reduce((total, { balance }) => total + BigInt(balance), 0n);
  const issued = BigInt(data.issuedSupply);
  if (holdings > issued || (pages === 1 && holdings !== issued))
    throw new Error('Shareholder quantities do not match this ownership snapshot.');
  return data;
}
