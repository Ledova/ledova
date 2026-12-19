import { REGISTER_ENTRY_COPY } from '../constants';
import type { OwnMemberEntry, RegisterEntry, RegisterEntryKind } from '../types';
import { shareCount } from './formatting';
import { formatShortDate } from './date';

export const CERTIFICATE_STATUSES = [
  ['all', 'All'],
  ['can_prepare', 'Can prepare'],
  ['reversed', 'Reversed'],
] as const;

export type CertificateStatus = (typeof CERTIFICATE_STATUSES)[number][0];

export type CertificateFilterValues = { search: string; status: CertificateStatus };

export const CERTIFICATE_FILTER_DEFAULTS: CertificateFilterValues = { search: '', status: 'all' };

export function isCertificateStatus(value: string): value is CertificateStatus {
  return CERTIFICATE_STATUSES.some(([status]) => value === status);
}

export const CERTIFICATE_NONE_DUE = 'None due, the entry was reversed';

export function emptyCompanyCertificates(symbol: string | undefined, filtered: boolean, more: boolean) {
  if (!symbol) return 'No share classes have been set up yet.';
  if (more) return 'No certificate records in these entries. More entries are available.';
  if (filtered) return 'No certificate records match these filters.';
  return `No issues or transfers to certify for ${symbol}. Opening balances and corrections don’t generate certificates.`;
}

export function certificateStatus(entry: { correctedBy?: unknown }): Exclude<CertificateStatus, 'all'> {
  return entry.correctedBy ? 'reversed' : 'can_prepare';
}

export function isCertificateEntry(entry: Pick<RegisterEntry, 'kind' | 'sequence'>) {
  return ['issue', 'transfer'].includes(entry.kind) && Number.isSafeInteger(entry.sequence) && entry.sequence > 0;
}

export function canPrepareCertificate(entry: Pick<RegisterEntry, 'kind' | 'sequence' | 'correctedBy'>) {
  return isCertificateEntry(entry) && !entry.correctedBy;
}

export function certificateFacts(
  entry: { kind: string; companyEventOn?: string | null; effectiveOn: string },
  symbol: string | undefined,
) {
  const kind = entry.kind.toLowerCase();
  const companyDated = ['issue', 'transfer'].includes(kind);
  const date = companyDated
    ? formatShortDate(entry.companyEventOn, 'Date not recorded')
    : formatShortDate(entry.effectiveOn);
  const ledgerDate =
    companyDated && entry.effectiveOn !== entry.companyEventOn ? formatShortDate(entry.effectiveOn) : null;
  const label = REGISTER_ENTRY_COPY.ENTRY_KINDS[kind as RegisterEntryKind] ?? 'Register change';
  return {
    entry: symbol ? `${label} · ${symbol}` : label,
    date,
    ledgerDate,
    dates: ledgerDate ? `${date} · ledger date ${ledgerDate}` : date,
  };
}

export function certificateContext(entry: Pick<RegisterEntry, 'kind' | 'changes' | 'companyEventOn' | 'effectiveOn'>) {
  const names = entry.changes.map((change) => change.name ?? 'Shareholder').join(' and ');
  return `${names}, ${certificateFacts(entry, undefined).date}`;
}

export function memberCertificateHistory(entries: OwnMemberEntry[], symbol: string) {
  const rows = [...entries]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((entry) => {
      const facts = certificateFacts(entry, undefined);
      return {
        uuid: entry.uuid,
        label: entry.kind.toLowerCase() === 'opening' ? 'Opening balance' : facts.entry,
        date: entry.correctedBy ? `${facts.dates} · Reversed` : facts.dates,
        change: `${entry.delta.startsWith('-') ? '-' : '+'}${shareCount(entry.delta.replace(/^-/, ''), symbol)}`,
      };
    });
  const note = entries.every((entry) =>
    ['opening', 'mirror_correction', 'correction'].includes(entry.kind.toLowerCase()),
  )
    ? 'Opening balances and corrections don’t generate certificates.'
    : 'Contact the company about certificates.';
  return { rows, note };
}
