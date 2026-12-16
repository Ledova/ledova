import { pageOf } from './paging';
import { HOLDER_TYPE_LABELS } from '../constants/business/register';
import type { CompanyShareTokenListItem, TokenHoldersResponse } from '../types';
import { formatShortDate } from './date';
import { shareCount, sharePercentage } from './formatting';
import type { Person } from './people';
import { searchRows } from './search';

type ShareholderHolding = { register: TokenHoldersResponse; holder: TokenHoldersResponse['holders'][number] };

type Shareholder = { member: string; name: string; holdings: ShareholderHolding[] };

function needsIdentityReview({ holder }: ShareholderHolding) {
  return holder.holderType === 'unidentified';
}

export function holdingPercentage({ register, holder }: ShareholderHolding) {
  const share = sharePercentage(holder.balance, register.issuedSupply);
  return share === 'Not recorded' ? '% of class not recorded' : `${share} of class`;
}

export function holdingFacts({ register, holder }: ShareholderHolding) {
  return [
    holdingPercentage({ register, holder }),
    HOLDER_TYPE_LABELS[holder.holderType],
    holder.enteredOn ? `added ${formatShortDate(holder.enteredOn)}` : 'date added not recorded',
  ].join(' · ');
}

export interface ShareChangeOptions {
  company: string;
  classes: CompanyShareTokenListItem[];
  registers: TokenHoldersResponse[];
  selected?: string;
  member?: string;
  hasRecipient: boolean;
}

export function shareChanges({ company, classes, registers, selected, member, hasRecipient }: ShareChangeOptions) {
  const scoped = registers.filter(({ token }) => !selected || token.uuid === selected);
  const opened = scoped.filter(({ initialized }) => initialized);
  const transferable = opened.filter(({ token }) =>
    classes.some((item) => item.companyUuid === company && item.uuid === token.uuid && item.isTransferable),
  );
  const opening = {
    id: 'opening',
    label: 'Record existing holdings',
    detail: 'Include shares held at opening.',
    registers: scoped.filter(({ holders }) => !member || !holders.some((holder) => holder.member === member)),
  } as const;
  const issue = {
    id: 'issue',
    label: 'Issue new shares',
    detail: 'Increase the number of shares in the class.',
    registers: opened,
  } as const;
  const incoming = {
    id: 'transfer',
    label: member ? 'Transfer in' : 'Transfer existing shares',
    detail: member
      ? 'This person receives shares.'
      : hasRecipient
        ? 'Move shares between people without changing the class total.'
        : 'Save the recipient first, then choose the shares to transfer.',
    registers: transferable.filter(({ holders }) =>
      holders.some((holder) => holder.member !== member && holder.holderType !== 'unidentified'),
    ),
  } as const;
  const outgoing = {
    id: 'outgoing',
    label: 'Transfer out',
    detail: 'This person sends shares.',
    registers: transferable.filter(({ holders }) =>
      holders.some((holder) => holder.member === member && holder.holderType !== 'unidentified'),
    ),
  } as const;
  const changes = member ? [outgoing, incoming, issue, opening] : [opening, issue, incoming];
  const available = changes
    .filter(({ registers }) => registers.length > 0)
    .map((change) => ({ ...change, only: change.registers.length === 1 ? change.registers[0] : undefined }));
  const first = available[0]?.only;
  const commonClass = available.every(({ only }) => only?.token.uuid === first?.token.uuid) ? first : undefined;
  return { changes: available, commonClass };
}

export function shareholderList(
  registers: TokenHoldersResponse[],
  people: readonly Person[],
  filter: { class: string; search: string; page: number },
) {
  const grouped = new Map<string, Shareholder>();
  for (const register of registers) {
    for (const holder of register.holders) {
      const existing = grouped.get(holder.member);
      const holding = { register, holder };
      if (existing) existing.holdings.push(holding);
      else
        grouped.set(holder.member, {
          member: holder.member,
          name: holder.name || HOLDER_TYPE_LABELS[holder.holderType],
          holdings: [holding],
        });
    }
  }
  const shareholders = [...grouped.values()].sort(
    (left, right) => left.name.localeCompare(right.name) || left.member.localeCompare(right.member),
  );
  const selected = registers.find(({ token }) => token.uuid === filter.class);
  const classFilter = selected?.token.uuid ?? '';
  const found = searchRows(
    classFilter
      ? shareholders.filter((member) => member.holdings.some(({ register }) => register.token.uuid === classFilter))
      : shareholders,
    (member) => [member.name, ...member.holdings.map(({ holder }) => holder.name ?? '')].join(' '),
    filter.search,
  );
  const withoutShares = classFilter
    ? []
    : searchRows(
        people.filter((person) => person.onRegister === false && !person.hasAwards && !person.awardOnly),
        (person) => `${person.name} ${person.residentialAddress}`,
        filter.search,
      );
  const count = found.length + withoutShares.length;
  const { start, end } = pageOf(count, filter.page);
  return {
    shareholders,
    classFilter,
    count,
    title: selected ? `Current shareholders · ${selected.token.symbol}` : 'Current shareholders',
    visibleClasses: selected ? [selected] : registers,
    shownShareholders: found.slice(start, end).map((member) => {
      const lines = member.holdings
        .filter(({ register }) => register.initialized && (!selected || register === selected))
        .map((holding) => ({
          key: holding.register.token.uuid,
          text: `${shareCount(holding.holder.balance, holding.register.token.symbol)} · ${holdingPercentage(holding)}`,
        }));
      const warning = member.holdings.some(needsIdentityReview) ? 'Identity needs review' : '';
      const summary = [...lines.map(({ text }) => text), warning].filter(Boolean).join(', ');
      return { ...member, lines, warning, summary };
    }),
    shownPeople: withoutShares.slice(Math.max(0, start - found.length), Math.max(0, end - found.length)),
    unresolved: shareholders.filter(({ holdings }) => holdings.some(needsIdentityReview)).length,
  };
}
