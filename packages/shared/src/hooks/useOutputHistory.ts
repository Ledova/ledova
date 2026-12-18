import { useQuery } from '@tanstack/react-query';
import { READ_TIMING } from '../constants/api';
import { getCompanyPacks } from '../services/companies';
import { getRegisterInspectionCopies } from '../services/company-tokens';
import { guardedCall } from '../utils/guarded';
import { useApiClient } from './useApiClient';
import { registerKey } from './useCompanyOwnership';
import type { OrderSubmissionOwner, OrderSubmissionSession } from './useSubmissionOwner';

export function inspectionCopiesKey(owner: OrderSubmissionOwner, token: string) {
  return [...registerKey(owner), 'inspection-copies', token];
}

export function companyPacksKey(owner: OrderSubmissionOwner, company: string) {
  return [...registerKey(owner), 'company-packs', company];
}

type HistoryQuery<Row> = {
  data?: Row[];
  isPending: boolean;
  isError: boolean;
  isFetching: boolean;
  refetch: () => unknown;
};

export type OutputHistoryState<Row> = {
  state: 'loading' | 'error' | 'list' | 'empty';
  title: string;
  noun: string;
  empty: string;
  rows: Row[];
  isRefreshing: boolean;
  retry: () => unknown;
};

function outputHistory<Row>(
  title: string,
  noun: string,
  empty: string,
  query: HistoryQuery<Row>,
): OutputHistoryState<Row> {
  return {
    state: query.isPending ? 'loading' : query.isError ? 'error' : query.data?.length ? 'list' : 'empty',
    title,
    noun,
    empty,
    rows: query.data ?? [],
    isRefreshing: query.isFetching,
    retry: () => query.refetch(),
  };
}

function useInspectionCopies(
  owner: OrderSubmissionOwner,
  token: string,
  guard: () => void,
  enabled: boolean,
  session?: OrderSubmissionSession,
) {
  const apiClient = useApiClient();
  return useQuery({
    queryKey: inspectionCopiesKey(owner, token),
    enabled,
    ...READ_TIMING,
    queryFn: async ({ signal }) => {
      const { data } = await guardedCall(guard, () =>
        getRegisterInspectionCopies(apiClient, token, {
          ...session?.requestConfig(),
          signal,
          ledovaSubmissionGuard: guard,
        }),
      );
      return data.copies;
    },
  });
}

function useCompanyPacks(
  owner: OrderSubmissionOwner,
  company: string,
  guard: () => void,
  enabled: boolean,
  session?: OrderSubmissionSession,
) {
  const apiClient = useApiClient();
  return useQuery({
    queryKey: companyPacksKey(owner, company),
    enabled,
    ...READ_TIMING,
    queryFn: async ({ signal }) => {
      const { data } = await guardedCall(guard, () =>
        getCompanyPacks(apiClient, company, { ...session?.requestConfig(), signal, ledovaSubmissionGuard: guard }),
      );
      return data.packs;
    },
  });
}

export function useInspectionCopyHistory(
  owner: OrderSubmissionOwner,
  token: string,
  guard: () => void,
  enabled: boolean,
  session?: OrderSubmissionSession,
) {
  return outputHistory(
    'Prepared copies',
    'prepared copies',
    'No inspection copies prepared yet.',
    useInspectionCopies(owner, token, guard, enabled, session),
  );
}

export function useCompanyPackHistory(
  owner: OrderSubmissionOwner,
  company: string,
  guard: () => void,
  enabled: boolean,
  session?: OrderSubmissionSession,
) {
  return outputHistory(
    'Prepared packs',
    'prepared packs',
    'No company packs prepared yet.',
    useCompanyPacks(owner, company, guard, enabled, session),
  );
}
