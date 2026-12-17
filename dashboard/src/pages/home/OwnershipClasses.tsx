import { useId, useState } from 'react';
import { CaretRightIcon } from '@phosphor-icons/react';
import {
  memberClassPosition,
  rankOwnershipClasses,
  searchRows,
  shareCount,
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
      {total === '0' && (
        <p className="text-sm text-text-muted">{personalOnly ? PERSONAL_OWNERSHIP.empty : 'No issued shares yet.'}</p>
      )}
      <div className={hasRing ? 'grid min-w-0 gap-4 md:grid-cols-2 md:items-center' : 'min-w-0'}>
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
                  className={`group flex w-full items-center gap-2 rounded-lg py-3 sm:gap-3 sm:px-2 text-left text-sm hover:bg-surface-tertiary focus-visible:bg-surface-tertiary ${highlighted === row.uuid ? 'bg-surface-tertiary' : ''}`}
                >
                  <span
                    aria-hidden
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: ownershipColor(classes, row.uuid) }}
                  />
                  <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1 sm:gap-x-3">
                    <span className="min-w-0 flex-1 basis-28">
                      <span className="block break-words font-medium text-text-primary">{row.name}</span>
                      <span
                        id={`${id}-${row.uuid}-facts`}
                        className="mt-0.5 block break-words text-xs tabular-nums text-text-muted"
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
                      </span>
                    </span>
                    <span
                      id={`${id}-${row.uuid}`}
                      className="ml-auto max-w-full break-words text-right font-medium tabular-nums"
                    >
                      {row.issuedSupply === null ? 'Not recorded' : shareCount(row.issuedSupply)}
                      <span className="sr-only"> {personalOnly ? 'held by you' : 'issued'}</span>
                      {hasMember &&
                        memberClassPosition(row, personalOnly)?.map((line) => (
                          <span key={line} className="mt-0.5 block text-xs font-normal text-text-muted">
                            <span className="sr-only">, </span>
                            {line}
                          </span>
                        ))}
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
      {(personalOnly || hasRing) && (
        <p className="text-xs text-text-muted">
          {personalOnly ? PERSONAL_OWNERSHIP.note : 'Percentages reflect issued shares, not voting power or value.'}
        </p>
      )}
    </>
  );
}
