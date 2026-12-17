import { useGuardedPagesQuery } from './useGuardedPagesQuery';
import { registerKey } from './useCompanyOwnership';
import { getRegisterAllotments } from '../services/register-allotments';
import { registerRows } from '../utils/register-rows';
import type { OrderSubmissionOwner, OrderSubmissionSession } from './useSubmissionOwner';

export function allotmentsKey(owner: OrderSubmissionOwner, token: string) {
  return [...registerKey(owner), 'allotments', token];
}

export function useRegisterAllotments(
  owner: OrderSubmissionOwner,
  company: string,
  token: string,
  guard: () => void,
  enabled = true,
  session?: OrderSubmissionSession,
) {
  return useGuardedPagesQuery({
    queryKey: allotmentsKey(owner, token),
    enabled,
    guard,
    session,
    read: (apiClient, page, config) => getRegisterAllotments(apiClient, { company, token, page }, config),
    transform: (rows) =>
      registerRows(
        rows,
        (row) => row.company === company && row.token === token,
        'The allotments do not belong to this class.',
      ),
  });
}
