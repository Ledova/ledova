import { useId, useRef, type ReactNode } from 'react';
import { formatShareCount, pageOf } from '@ledova/shared';
import { FIELD_BASE, LABEL } from '@components/fieldClass';
import { Actions, PageAction } from '@components/Page';
import type { ListParams } from '@hooks/useListParams';
import { LoadError } from '@components/Ledger';

export type Noun = readonly [string, string];

export const TABLE_SCROLL_CLASS = 'relative max-w-full overflow-x-auto';
export const TABLE_HEADER_CLASS = 'text-xs text-text-muted';

const counted = (count: number, [one, many]: Noun) => `${formatShareCount(String(count))} ${count === 1 ? one : many}`;

interface Column {
  label: string;
  detail?: string;
  align?: 'right';
  hidden?: boolean;
}

export function Table({ caption, columns, children }: { caption: string; columns: Column[]; children: ReactNode }) {
  return (
    <div className={TABLE_SCROLL_CLASS}>
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className={TABLE_HEADER_CLASS}>
          <tr>
            {columns.map((column) => (
              <th
                key={column.label}
                scope="col"
                className={`px-4 py-3 font-medium ${column.align === 'right' ? 'text-right' : ''}`}
              >
                {column.hidden ? <span className="sr-only">{column.label}</span> : column.label}
                {column.detail && <span className="sr-only"> {column.detail}</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border-subtle">{children}</tbody>
      </table>
    </div>
  );
}

export function ListSearch({
  label,
  list,
  noun,
  count,
  filtered = false,
}: {
  label: string;
  list: ListParams<string>;
  noun: Noun;
  count: number | undefined;
  filtered?: boolean;
}) {
  const id = useId();
  const field = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-col gap-2">
      <div className="min-w-0">
        <label htmlFor={`${id}search`} className={LABEL}>
          {label}
        </label>
        <div className="mt-1 flex gap-2">
          <input
            ref={field}
            id={`${id}search`}
            type="search"
            value={list.typed}
            maxLength={100}
            autoComplete="off"
            data-1p-ignore
            className={`${FIELD_BASE} min-h-11 min-w-0 flex-1 sm:min-h-0 [&::-webkit-search-cancel-button]:hidden`}
            onChange={(event) => list.type(event.target.value)}
          />
          {(list.typed || list.search) && (
            <PageAction
              label="Clear"
              context={label}
              onClick={() => {
                list.clear();
                field.current?.focus();
              }}
            />
          )}
        </div>
      </div>
      <p role="status" className="text-sm text-text-muted">
        {count === undefined || !(list.search || filtered)
          ? ''
          : `${count === 0 ? `No ${noun[1]}` : counted(count, noun)} ${count === 1 ? 'matches' : 'match'}${list.search ? ' your search' : ''}.`}
      </p>
    </div>
  );
}

export function Pager({
  label,
  page: requested,
  onPage,
  noun,
  count,
}: {
  label: string;
  page: number;
  onPage: (page: number) => void;
  noun: Noun;
  count: number;
}) {
  const nav = useRef<HTMLElement>(null);
  if (count === 0) return null;
  const { pages, page, first, last } = pageOf(count, requested);
  const go = (next: number) => {
    onPage(next);
    requestAnimationFrame(() => {
      const top = (nav.current?.closest('section') ?? nav.current?.parentElement)?.getBoundingClientRect().top;
      if (top !== undefined && top < 72) window.scrollBy({ top: top - 72 });
    });
  };
  return (
    <nav ref={nav} aria-label={label} className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm tabular-nums text-text-muted">
        {`${formatShareCount(String(first))}–${formatShareCount(String(last))} of ${counted(count, noun)}`}
      </p>
      {pages > 1 && (
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <PageAction label="Previous" context={label} disabled={page === 1} onClick={() => go(page - 1)} />
          <span className="text-sm tabular-nums text-text-muted">
            Page {formatShareCount(String(page))} of {formatShareCount(String(pages))}
          </span>
          <PageAction label="Next" context={label} disabled={page === pages} onClick={() => go(page + 1)} />
        </div>
      )}
    </nav>
  );
}

export function LoadMore({
  noun,
  hasMore,
  failed,
  loading,
  disabled = false,
  onLoad,
}: {
  noun: Noun;
  hasMore: boolean;
  failed: boolean;
  loading: boolean;
  disabled?: boolean;
  onLoad: () => void;
}) {
  if (failed)
    return (
      <LoadError retry={onLoad} busy={disabled}>
        More {noun[1]} could not be loaded. The list is incomplete.
      </LoadError>
    );
  return hasMore ? (
    <Actions>
      <PageAction
        label="Load more"
        context={noun[1]}
        busy={loading}
        busyLabel="Loading…"
        onClick={onLoad}
        disabled={disabled}
      />
    </Actions>
  ) : null;
}
