import { useQuery, type QueryKey } from '@tanstack/react-query';
import type { AxiosInstance, AxiosRequestConfig } from 'axios';
import { READ_TIMING } from '../constants/api';
import type { PaginatedResponse } from '../types';
import { readGuardedPages } from '../utils/pagination';
import { useApiClient } from './useApiClient';
import type { OrderSubmissionSession } from './useSubmissionOwner';

export function useGuardedPagesQuery<Row>({
  queryKey,
  enabled = true,
  guard,
  session,
  read,
  transform,
}: {
  queryKey: QueryKey;
  enabled?: boolean;
  guard: () => void;
  session?: OrderSubmissionSession;
  read: (
    apiClient: AxiosInstance,
    page: number,
    config: AxiosRequestConfig,
  ) => Promise<{ data: PaginatedResponse<Row> }>;
  transform?: (rows: Row[]) => Row[];
}) {
  const apiClient = useApiClient();
  return useQuery({
    queryKey,
    enabled,
    queryFn: async () => {
      const rows = await readGuardedPages(guard, (page, config) => read(apiClient, page, config), session);
      return transform ? transform(rows) : rows;
    },
    ...READ_TIMING,
  });
}
