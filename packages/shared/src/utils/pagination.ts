import type { AxiosRequestConfig } from 'axios';
import type { PaginatedResponse } from '../types';
import type { OrderSubmissionSession } from '../hooks/useSubmissionOwner';

export const getNextPageParam = <T>(lastPage: PaginatedResponse<T> | undefined): number | undefined => {
  if (!lastPage?.next) return undefined;
  const page = new URL(lastPage.next).searchParams.get('page');
  return page ? Number(page) : undefined;
};

export const assertNextPageAdvances = (page: number, data: PaginatedResponse<unknown>): void => {
  const next = getNextPageParam(data);
  if (data.next && (next === undefined || !Number.isInteger(next) || next <= page)) {
    throw new Error('Pagination did not advance');
  }
};

export async function readEveryPage<T>(read: (page: number) => Promise<{ data: PaginatedResponse<T> }>): Promise<T[]> {
  const items: T[] = [];
  let page: number | undefined = 1;
  while (page !== undefined) {
    const { data } = await read(page);
    items.push(...data.results);
    assertNextPageAdvances(page, data);
    page = getNextPageParam(data);
  }
  return items;
}

export async function readGuardedPages<T>(
  guard: () => void,
  read: (page: number, config: AxiosRequestConfig) => Promise<{ data: PaginatedResponse<T> }>,
  session?: OrderSubmissionSession,
  extra?: AxiosRequestConfig,
): Promise<T[]> {
  return readEveryPage(async (page) => {
    guard();
    const response = await read(page, { ...session?.requestConfig(), ...extra, ledovaSubmissionGuard: guard });
    guard();
    return response;
  });
}

export function firstOfEach<Row>(rows: Row[], uuidOf: (row: Row) => string) {
  const kept = new Map<string, Row>();
  for (const row of rows) if (!kept.has(uuidOf(row))) kept.set(uuidOf(row), row);
  return [...kept.values()];
}
