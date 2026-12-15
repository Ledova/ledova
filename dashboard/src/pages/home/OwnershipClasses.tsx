import { useId, useState } from 'react';
import { CaretRightIcon } from '@phosphor-icons/react';
import {
  formatShareCount,
  rankOwnershipClasses,
  searchRows,
  sharePercentage,
  type OwnershipClass,
  PAGE_SIZE,
  PERSONAL_OWNERSHIP,
  pageOf,
  pageWith,
} from '@ledova/shared';
import { ListSearch, Pager } from '@components/List';
import { OwnershipRing } from './OwnershipRing';
import { ownershipColor } from './ownershipColors';
import type { ListParams } from '@hooks/useListParams';

export function OwnershipClasses({
  classes,
  total,
  complete,
  personalOnly,
  hasMember,
  selected,
  onSelect,
  list,
}: {
  classes: OwnershipClass[];
  total: string | null;
  complete: boolean;
  personalOnly: boolean;
  hasMember: boolean;
  selected: string | null;
  onSelect: (uuid: string) => void;
  list: ListParams<string>;
}) {
  const id = useId();
  const [hovered, setHovered] = useState<string | null>(null);
  const [focused, setFocused] = useState<string | null>(null);
  const highlighted = hovered ?? focused ?? selected;
  const ranked = rankOwnershipClasses(classes);
  const found = searchRows(ranked, (row) => `${row.name} ${row.symbol}`, list.search);
  const [browsed, setBrowsed] = useState<{ scope: string; page: number } | null>(null);
  const scope = `${selected}/${list.search}`;
  const requested = !selected
    ? list.page
    : browsed?.scope === scope
      ? browsed.page
      : pageWith(found.findIndex(({ uuid }) => uuid === selected));
  const place = pageOf(found.length, requested);
  const turn = (page: number) => (selected ? setBrowsed({ scope, page }) : list.setPage(page));
  const shown = found.slice(place.start, place.end);
  if (personalOnly && classes.length === 0)
    return <p className="text-sm text-text-muted">{PERSONAL_OWNERSHIP.empty}</p>;
  const hasRing = complete && total !== null && total !== '0';
  return (
    <>
      <p className="text-sm text-text-muted">
        {personalOnly ? 'Your issued shares by class' : 'Company ownership by issued share count'}
      </p>
      {!complete && classes.length > 0 && (
        <p role="status" className="text-sm text-text-muted">
          Company totals are incomplete until every class has an opened ledger.
        </p>
      )}
      {total === '0' && (
        <p className="text-sm text-text-muted">{personalOnly ? PERSONAL_OWNERSHIP.empty : 'No issued shares yet.'}</p>
      )}
      <div className={hasRing ? 'grid min-w-0 gap-4 md:grid-cols-2 md:items-start' : 'min-w-0'}>
        {hasRing && (
          <OwnershipRing
            classes={classes}
            issuedSupply={total}
            personalOnly={personalOnly}
            highlighted={highlighted}
            onHighlight={setHovered}
            onSelect={onSelect}
          />
        )}
        <div className="flex min-w-0 flex-col gap-3">
          {classes.length > PAGE_SIZE && (
            <ListSearch
              label="Search share classes"
              list={list}
              noun={['share class', 'share classes']}
              count={found.length}
            />
          )}
          <ul aria-label="Share classes" className="divide-y divide-border-subtle">
            {shown.map((row) => (
              <li key={row.uuid}>
                <button
                  type="button"
                  data-class-uuid={row.uuid}
                  aria-label={`Explore ${row.name} (${row.symbol})`}
                  aria-pressed={row.uuid === selected}
                  aria-describedby={`${id}-${row.uuid} ${id}-${row.uuid}-facts`}
                  onClick={() => onSelect(row.uuid)}
                  onMouseEnter={() => setHovered(row.uuid)}
                  onMouseLeave={() => setHovered(null)}
                  onFocus={() => setFocused(row.uuid)}
                  onBlur={() => setFocused(null)}
                  className={`group flex w-full items-center gap-3 rounded-lg px-2 py-3 text-left text-sm hover:bg-surface-tertiary focus-visible:bg-surface-tertiary ${highlighted === row.uuid ? 'bg-surface-tertiary' : ''}`}
                >
                  <span
                    aria-hidden
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: ownershipColor(classes, row.uuid) }}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 break-words font-medium text-text-primary">{row.name}</span>
                      <span id={`${id}-${row.uuid}`} className="shrink-0 tabular-nums text-text-primary">
                        {row.issuedSupply === null ? 'Not recorded' : formatShareCount(row.issuedSupply)}
                        <span className="sr-only"> {personalOnly ? 'held by you' : 'issued shares'}</span>
                      </span>
                    </span>
                    <span
                      id={`${id}-${row.uuid}-facts`}
                      className="block break-words text-xs tabular-nums text-text-muted"
                    >
                      {row.symbol}
                      {hasRing && row.issuedSupply !== null && (
                        <>
                          {' · '}
                          {sharePercentage(row.issuedSupply, total)}
                          {hasMember ? (
                            ` ${personalOnly ? PERSONAL_OWNERSHIP.basis : PERSONAL_OWNERSHIP.companyBasis}`
                          ) : (
                            <span className="sr-only"> of company issued shares</span>
                          )}
                        </>
                      )}
                      {!personalOnly && hasMember && row.ownShares !== null && BigInt(row.ownShares) > 0n && (
                        <> · You: {formatShareCount(row.ownShares)}</>
                      )}
                    </span>
                  </span>
                  <CaretRightIcon aria-hidden className="h-4 w-4 shrink-0 text-text-muted" />
                </button>
              </li>
            ))}
          </ul>
          {found.length === 0 && (
            <p className="text-sm text-text-muted">
              {classes.length === 0 ? 'No share classes yet.' : 'No share classes match your search.'}
            </p>
          )}
          {classes.length > PAGE_SIZE && (
            <Pager
              label="Share classes"
              page={place.page}
              onPage={turn}
              noun={['share class', 'share classes']}
              count={found.length}
            />
          )}
        </div>
      </div>
      <p className="text-xs text-text-muted">
        {personalOnly ? PERSONAL_OWNERSHIP.note : 'Share counts show composition, not voting power or value.'}
      </p>
    </>
  );
}
