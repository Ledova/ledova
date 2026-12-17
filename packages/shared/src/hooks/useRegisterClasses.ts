import { getRegisterClasses } from '../services/company-tokens';
import { useGuardedPagesQuery } from './useGuardedPagesQuery';
import { registerClassesKey } from './useCompanyOwnership';
import type { OrderSubmissionOwner, OrderSubmissionSession } from './useSubmissionOwner';

export function useRegisterClasses(
  owner: OrderSubmissionOwner | null,
  guard: () => void,
  session?: OrderSubmissionSession,
  available = true,
) {
  return useGuardedPagesQuery({
    queryKey: registerClassesKey(owner),
    enabled: available && !!owner,
    guard,
    session,
    read: (apiClient, page, config) => getRegisterClasses(apiClient, { page }, config),
  });
}
