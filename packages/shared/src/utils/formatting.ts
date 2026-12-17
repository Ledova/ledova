import type { Company } from '../types';

export const formatShareCount = (shares: string) => shares.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

export function formatCompanyAddress(company?: Company | null) {
  const street = [
    company?.addressLine1,
    company?.addressLine2,
    [company?.city, company?.state, company?.postcode].filter(Boolean).join(' '),
  ].filter(Boolean);
  return street.length ? [...street, company?.country].filter(Boolean).join(', ') : '';
}

export function formatMoney(amount: string, currency: string): string {
  const [whole = '0', fraction = ''] = amount.split('.');
  return `${currency}\u00a0${formatShareCount(whole)}.${fraction.padEnd(2, '0')}`;
}

export const shortReference = (uuid: string) => uuid.slice(0, 8);

export const shareChange = (shares: string) =>
  shares.startsWith('-') ? formatShareCount(shares) : `+${formatShareCount(shares)}`;

export function signedShares(shares: bigint) {
  const size = formatShareCount((shares < 0n ? -shares : shares).toString());
  return shares < 0n ? `−${size}` : `+${size}`;
}

export function shareCount(shares: string | number, kind?: string) {
  const count = String(shares);
  return `${formatShareCount(count)} ${kind ? `${kind} ` : ''}${count === '1' ? 'share' : 'shares'}`;
}

export function sharePercentage(shares: string, total: string | null) {
  if (total === null || total === '0') return 'Not recorded';
  const part = BigInt(shares);
  const whole = BigInt(total);
  const rounded = (part * 10000n + whole / 2n) / whole;
  if (rounded === 0n && part > 0n) return '<0.01%';
  if (rounded === 10000n && part < whole) return '>99.99%';
  return `${(Number(rounded) / 100).toFixed(2)}%`;
}
