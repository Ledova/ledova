import { useSubmissionOwner, type OrderSubmissionOwner } from '@ledova/shared';
import { useMemberRecordsState } from '../contexts';
import { orderSubmissionSession } from '../services/orderSubmissions';
import { useRetainedScope } from './useRetainedScope';

export type RetainedCompanyScopeProps = {
  owner: OrderSubmissionOwner;
  currentOwner: () => OrderSubmissionOwner | null;
  accountOwner: () => OrderSubmissionOwner | null;
  available: boolean;
  company: string;
};

export function useRetainedCompanyScope(company: string, requested: string) {
  const { owner, boundary, preferences } = useSubmissionOwner(orderSubmissionSession);
  const { directory, companies } = useMemberRecordsState();
  const readable = companies.some((row) => row.uuid === company && row.canReadRegister);
  const scope = useRetainedScope(
    owner,
    boundary.get,
    requested,
    !preferences.isError &&
      !preferences.isFetching &&
      readable &&
      !directory.hasError &&
      !directory.isLoading &&
      !directory.isRefreshing,
  );
  return { owner, scope, accountOwner: boundary.get };
}
