import { getRegisterParticularsChanges } from '../services/register-particulars';
import { registerRows } from '../utils/register-rows';
import { useGuardedPagesQuery } from './useGuardedPagesQuery';
import { particularsKey } from './useParticularsEdit';
import type { OrderSubmissionOwner, OrderSubmissionSession } from './useSubmissionOwner';

export function useRegisterParticulars(
  owner: OrderSubmissionOwner,
  company: string,
  guard: () => void,
  enabled = true,
  session?: OrderSubmissionSession,
) {
  return useGuardedPagesQuery({
    queryKey: particularsKey(owner, company),
    enabled,
    guard,
    session,
    read: (apiClient, page, config) => getRegisterParticularsChanges(apiClient, { company, page }, config),
    transform: (changes) =>
      registerRows(
        changes,
        (change) => change.company === company,
        'The particulars changes did not identify this company.',
        'first',
      ),
  });
}
