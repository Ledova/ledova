import { getRegisterTransfers } from '../services/register-transfers';
import { useGuardedPagesQuery } from './useGuardedPagesQuery';
import { registerKey } from './useCompanyOwnership';
import type { OrderSubmissionOwner, OrderSubmissionSession } from './useSubmissionOwner';

export function transfersKey(owner: OrderSubmissionOwner, token: string) {
  return [...registerKey(owner), 'transfers', token];
}

export function useRegisterTransfers(
  owner: OrderSubmissionOwner,
  company: string,
  token: string,
  guard: () => void,
  enabled = true,
  session?: OrderSubmissionSession,
) {
  return useGuardedPagesQuery({
    queryKey: transfersKey(owner, token),
    enabled,
    guard,
    session,
    read: (apiClient, page, config) => getRegisterTransfers(apiClient, { token, page }, config),
    transform: (transfers) => {
      if (transfers.some((transfer) => transfer.token !== token || transfer.company !== company))
        throw new Error('The transfers do not belong to this share class.');
      return transfers.sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt));
    },
  });
}
