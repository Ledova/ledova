import { getRegisterParticularsChanges } from '../services/register-particulars';
import { firstOfEach } from '../utils/pagination';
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
    transform: (changes) => {
      if (changes.some((change) => change.company !== company))
        throw new Error('The particulars changes did not identify this company.');
      return firstOfEach(changes, ({ uuid }) => uuid).sort(
        (left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt),
      );
    },
  });
}
