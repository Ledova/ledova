import { getRegisterImports } from '../services/register-imports';
import { useGuardedPagesQuery } from './useGuardedPagesQuery';
import { registerKey } from './useCompanyOwnership';
import type { OrderSubmissionOwner, OrderSubmissionSession } from './useSubmissionOwner';

export function importsKey(owner: OrderSubmissionOwner, token: string) {
  return [...registerKey(owner), 'imports', token];
}

export function useRegisterImports(
  owner: OrderSubmissionOwner,
  token: string,
  guard: () => void,
  enabled = true,
  session?: OrderSubmissionSession,
) {
  return useGuardedPagesQuery({
    queryKey: importsKey(owner, token),
    enabled,
    guard,
    session,
    read: (apiClient, page, config) => getRegisterImports(apiClient, { token, page }, config),
    transform: (imports) => {
      if (imports.some((proposal) => proposal.token !== token))
        throw new Error('The imports did not identify this share class.');
      return [...imports].sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt));
    },
  });
}
