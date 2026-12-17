import type { CompanyOwnershipSummary } from '../types/domain/company-token';
import type { OwnMemberRecord } from '../types/domain/member-access';
import { formatDate } from './date';
import { formatShareCount, shareCount, sharePercentage } from './formatting';
import { validMemberHoldings } from './share-quantities';

export type OwnershipClass = Pick<
  CompanyOwnershipSummary['classes'][number],
  'uuid' | 'name' | 'symbol' | 'issuedSupply' | 'initialized' | 'totalHolders'
> & {
  ownShares: string | null;
};

export function memberClassPosition({ ownShares, issuedSupply }: OwnershipClass, personalOnly: boolean) {
  if (personalOnly || ownShares === null || BigInt(ownShares) === 0n) return null;
  const held = `You hold ${formatShareCount(ownShares)}`;
  return issuedSupply === null || issuedSupply === '0'
    ? [held]
    : [held, `${sharePercentage(ownShares, issuedSupply)} of class`];
}

export function memberLabel({ awards }: OwnMemberRecord) {
  return awards.length ? `Member · ${awards.length} employee award${awards.length === 1 ? '' : 's'}` : 'Member';
}

function awardHistory(award: OwnMemberRecord['awards'][number]) {
  const originals = new Map(award.vestings.map((entry) => [entry.uuid, entry]));
  return [
    ...award.vestings.map(({ uuid, vestedOn, shares }) => ({
      key: `vest-${uuid}`,
      date: vestedOn,
      text: `${shareCount(shares)} vested`,
    })),
    ...award.vestingReversals.map(({ uuid, vesting, companyEventOn, reversedShares, reason }) => {
      const original = originals.get(vesting);
      const source = original
        ? `${formatShareCount(original.shares)} vested on ${formatDate(original.vestedOn)}`
        : 'an earlier vesting';
      return {
        key: `reverse-${uuid}`,
        date: companyEventOn,
        text: `Vesting reversed for ${shareCount(reversedShares)} from ${source} · ${reason}`,
      };
    }),
    ...award.ends.map(({ uuid, companyEventOn, unvestedShares, vestedShares, reason }) => ({
      key: `end-${uuid}`,
      date: companyEventOn,
      text: `Unissued rights ended · ${formatShareCount(unvestedShares)} unvested and ${formatShareCount(vestedShares)} vested · ${reason}`,
    })),
  ].sort((a, b) => a.date.localeCompare(b.date));
}

export function ownershipClassFacts(view: { personalOnly: boolean }, chosen: OwnershipClass, hasRecord: boolean) {
  return [
    { label: 'Share class', value: chosen.symbol },
    ...(!view.personalOnly
      ? [
          {
            label: 'Issued shares',
            value: chosen.issuedSupply === null ? 'Not recorded' : formatShareCount(chosen.issuedSupply),
          },
        ]
      : []),
    ...(hasRecord
      ? [
          {
            label: 'Your shares',
            value: chosen.ownShares === null ? 'Not recorded' : formatShareCount(chosen.ownShares),
          },
        ]
      : []),
    ...(hasRecord &&
    !view.personalOnly &&
    chosen.issuedSupply !== null &&
    chosen.issuedSupply !== '0' &&
    chosen.ownShares !== null
      ? [
          {
            label: 'Your share of this class',
            value: sharePercentage(chosen.ownShares, chosen.issuedSupply),
          },
        ]
      : []),
  ];
}

export function memberAwards(record: OwnMemberRecord, classes: OwnershipClass[] | undefined, token: string | null) {
  const multiple = record.awards.length > 1;
  return record.awards.flatMap((award, index) => {
    if (token && award.token !== token) return [];
    const name = (classes ?? record.classes).find((row) => row.uuid === award.token)?.name;
    const heading = multiple ? `Award ${index + 1}${name ? ` · ${name}` : ''}` : (name ?? 'Employee award');
    const details = multiple ? `details for award ${index + 1}` : 'award details';
    return [
      {
        award,
        title: `${heading} · ${formatDate(award.termsOn)}`,
        show: `Show ${details}`,
        hide: `Hide ${details}`,
        history: awardHistory(award),
      },
    ];
  });
}

export function ownershipView(summary: CompanyOwnershipSummary | undefined, record: OwnMemberRecord | undefined) {
  if (record && !validMemberHoldings(record.classes)) return null;
  const recorded = summary ?? (record ? sharedMemberOwnership(record) : null);
  const company =
    recorded && recorded.classes.length === 0
      ? { ...recorded, complete: false, issuedSupply: null, totalHolders: null }
      : recorded;
  if (company) {
    const classes: OwnershipClass[] = company.classes.map((row) => ({
      ...row,
      ownShares:
        record && row.initialized ? (record.classes.find(({ uuid }) => uuid === row.uuid)?.shares ?? '0') : null,
    }));
    if (
      classes.some(
        (row) =>
          row.initialized &&
          row.issuedSupply !== null &&
          row.ownShares !== null &&
          BigInt(row.ownShares) > BigInt(row.issuedSupply),
      )
    )
      return null;
    return { classes, total: company.issuedSupply, complete: company.complete, personalOnly: false, summary: company };
  }
  if (!record) return null;
  const classes: OwnershipClass[] = record.classes.map((row) => ({
    uuid: row.uuid,
    name: row.name,
    symbol: row.symbol,
    issuedSupply: row.shares,
    ownShares: row.shares,
    initialized: true,
    totalHolders: null,
  }));
  return {
    classes,
    total: String(classes.reduce((sum, row) => sum + BigInt(row.ownShares!), 0n)),
    complete: true,
    personalOnly: true,
    summary: null,
  };
}

const WHOLE = /^(0|[1-9][0-9]*)$/;
const quantity = (value: string | null): value is string => value !== null && WHOLE.test(value);
const count = (value: number | null) => value !== null && Number.isSafeInteger(value) && value >= 0;
type SharedOwnership = NonNullable<OwnMemberRecord['ownership']>;

function sharedMemberOwnership(record: OwnMemberRecord): SharedOwnership | null {
  const summary = record.ownership;
  if (
    !summary ||
    summary.company !== record.company.uuid ||
    !Array.isArray(summary.classes) ||
    new Set(summary.classes.map(({ uuid }) => uuid)).size !== summary.classes.length
  )
    return null;
  if (record.classes.some((row) => BigInt(row.shares) > 0n && !summary.classes.some(({ uuid }) => uuid === row.uuid)))
    return null;
  for (const row of summary.classes) {
    const held = record.classes.find(({ uuid }) => uuid === row.uuid)?.shares ?? '0';
    if (quantity(row.ownShares) && BigInt(row.ownShares) !== BigInt(held)) return null;
    if (
      row.initialized
        ? !quantity(row.issuedSupply) ||
          !quantity(row.ownShares) ||
          !count(row.totalHolders) ||
          BigInt(row.ownShares) > BigInt(row.issuedSupply)
        : row.issuedSupply !== null || row.ownShares !== null || row.totalHolders !== null
    )
      return null;
  }
  if (summary.complete) {
    if (
      !quantity(summary.issuedSupply) ||
      !count(summary.totalHolders) ||
      summary.classes.some(({ initialized }) => !initialized) ||
      summary.classes.reduce((total, row) => total + BigInt(row.issuedSupply!), 0n) !== BigInt(summary.issuedSupply)
    )
      return null;
  } else if (summary.issuedSupply !== null || summary.totalHolders !== null) return null;
  return summary;
}

export type OwnershipView = NonNullable<ReturnType<typeof ownershipView>>;

export function ownershipMetrics({ classes, summary, total }: OwnershipView, member: boolean) {
  const figures: [label: string, value: string, shortLabel?: string][] = [];
  if (summary) {
    if (member) {
      const held = classes.reduce((sum, row) => sum + BigInt(row.ownShares ?? '0'), 0n);
      figures.push(['Your shares', formatShareCount(String(held))]);
    }
    figures.push(
      ['Issued shares', summary.issuedSupply === null ? 'Not complete' : formatShareCount(summary.issuedSupply)],
      [
        'Current shareholders',
        summary.totalHolders === null ? 'Not complete' : formatShareCount(String(summary.totalHolders)),
        'Shareholders',
      ],
      ['Share classes', String(classes.length), 'Classes'],
    );
  } else {
    figures.push(
      ['Your issued shares', formatShareCount(total ?? '0')],
      ['Classes held', String(classes.filter((row) => BigInt(row.ownShares ?? '0') > 0n).length)],
    );
  }
  const unopened = classes.filter((row) => !row.initialized).length;
  const notice = unopened
    ? `Company totals are not complete. ${unopened} ${unopened === 1 ? 'share class still needs' : 'share classes still need'} setup.`
    : null;
  const longValue = figures.some(([, value]) => value.length > (figures.length === 3 ? 7 : 9));
  return { figures, notice, longValue };
}

export function rankOwnershipClasses<T extends { issuedSupply: string | null; name: string }>(classes: readonly T[]) {
  return [...classes].sort((left, right) => {
    const delta = BigInt(right.issuedSupply ?? '0') - BigInt(left.issuedSupply ?? '0');
    return delta > 0n ? 1 : delta < 0n ? -1 : left.name.localeCompare(right.name);
  });
}

export function ownershipColorIndex(classes: ReadonlyArray<{ uuid: string }>, uuid: string) {
  const index = classes
    .map((item) => item.uuid)
    .sort()
    .indexOf(uuid);
  return ((Math.max(0, index) % 6) + 1) as 1 | 2 | 3 | 4 | 5 | 6;
}
