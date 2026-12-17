import { useQuery } from '@tanstack/react-query';
import { READ_TIMING } from '../constants/api';
import { getRegisterClasses } from '../services/company-tokens';
import { readGuardedPages } from '../utils/pagination';
import { useApiClient } from './useApiClient';
import { registerClassesKey } from './useCompanyOwnership';
import type { OrderSubmissionOwner, OrderSubmissionSession } from './useSubmissionOwner';

export function useRegisterClasses(
  owner: OrderSubmissionOwner | null,
  guard: () => void,
  session?: OrderSubmissionSession,
  available = true,
) {
  const apiClient = useApiClient();
  return useQuery({
    queryKey: registerClassesKey(owner),
    enabled: available && !!owner,
    queryFn: () => readGuardedPages(guard, (page, config) => getRegisterClasses(apiClient, { page }, config), session),
    ...READ_TIMING,
  });
}
