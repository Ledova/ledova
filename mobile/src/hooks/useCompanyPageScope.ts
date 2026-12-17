import { useSubmissionOwner, useUserPreferences } from '@ledova/shared';
import { useMemberRecordsState } from '../contexts/index';
import { orderSubmissionSession } from '../services/orderSubmissions';
import { useRetainedScope } from './useRetainedScope';

export function useCompanyPageScope() {
  const { owner, boundary } = useSubmissionOwner(orderSubmissionSession);
  const { directory, companies, company, companySelection } = useMemberRecordsState();
  const preferences = useUserPreferences();
  const currentOwner = boundary.get;
  const choosing =
    directory.isLoading || directory.isRefreshing || preferences.isFetching || (!company && companies.length > 0);
  const scope = useRetainedScope(
    owner,
    currentOwner,
    company?.uuid,
    !preferences.isError && !!company?.canReadRegister && !directory.hasError && !choosing,
    companySelection,
  );
  return { owner, currentOwner, scope, choosing, directory };
}
