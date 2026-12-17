import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, type Location } from 'react-router-dom';

const SEARCH_DELAY_MS = 300;
const SEARCH_MAX_LENGTH = 100;

export interface ListParams<F extends string> {
  typed: string;
  type(text: string): void;
  clear(): void;
  search: string;
  filters: Record<F, string>;
  setFilter(name: F, value: string, options?: { clearSearch?: boolean; page?: number }): void;
  page: number;
  setPage(page: number, replace?: boolean): void;
}

export function useListParams<F extends string = never>(
  filterNames: readonly F[] = [],
  { preserveState = true } = {},
): ListParams<F> {
  const location = useLocation();
  const navigate = useNavigate();
  const latest = useRef<Pick<Location, 'search' | 'hash' | 'state'>>(location);
  useLayoutEffect(() => {
    latest.current = location;
  }, [location]);
  const params = new URLSearchParams(location.search);
  const search = (params.get('q') ?? '').slice(0, SEARCH_MAX_LENGTH);
  const page = Math.max(1, Math.floor(Number(params.get('page'))) || 1);
  const [typed, setTyped] = useState(search);
  const [written, setWritten] = useState(search);
  const [seen, setSeen] = useState(search);
  if (search !== seen) {
    setSeen(search);
    if (search !== written) {
      setWritten(search);
      setTyped(search);
    }
  }
  const update = (changes: Record<string, string>, replace = false) => {
    const { search: current, hash } = latest.current;
    const state = preserveState ? latest.current.state : null;
    const next = new URLSearchParams(current);
    for (const [name, value] of Object.entries(changes)) {
      if (value) next.set(name, value);
      else next.delete(name);
    }
    if (!('page' in changes)) next.delete('page');
    const query = next.toString();
    latest.current = { search: query ? `?${query}` : '', hash, state };
    navigate({ search: latest.current.search, hash }, { replace, state });
  };
  const pageParam = (next: number) => (next > 1 ? String(next) : '');
  const write = (text: string) => {
    setWritten(text);
    update({ q: text }, true);
  };
  useEffect(() => {
    const text = typed.trim();
    if (text === written) return;
    const timer = setTimeout(() => write(text), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [typed, written, location.pathname]);
  return {
    typed,
    type: setTyped,
    clear: () => {
      setTyped('');
      write('');
    },
    search,
    filters: Object.fromEntries(filterNames.map((name) => [name, params.get(name) ?? ''])) as Record<F, string>,
    setFilter: (name, value, { clearSearch = false, page = 1 } = {}) => {
      if (clearSearch) {
        setTyped('');
        setWritten('');
      }
      update({ [name]: value, ...(clearSearch ? { q: '' } : {}), page: pageParam(page) });
    },
    page,
    setPage: (next, replace = false) => update({ page: pageParam(next) }, replace),
  };
}
