import { useUserPreferences, type OrderSubmissionOwner } from '@ledova/shared';
import { AccountCheck } from './AccountCheck';
import { CompanyContextNotice } from './CompanyContextNotice';
import { LoadError, Loading } from './Ledger';
import { useMemberRecordsState } from '../contexts';

export function RegisterAccess({ owner }: { owner: OrderSubmissionOwner | null }) {
  const preferences = useUserPreferences();
  const { directory } = useMemberRecordsState();
  return (
    <CompanyAccessNotice
      accountReady={!!owner && !preferences.isError}
      directory={directory}
      choosing={directory.isLoading || directory.isRefreshing || preferences.isFetching}
    />
  );
}

export function CompanyAccessNotice({
  accountReady,
  directory,
  choosing,
  loadingMessage = 'Loading the register…',
}: {
  accountReady: boolean;
  directory: ReturnType<typeof useMemberRecordsState>['directory'];
  choosing: boolean;
  loadingMessage?: string;
}) {
  return !accountReady ? (
    <AccountCheck />
  ) : directory.hasError ? (
    <LoadError retry={directory.retry} busy={directory.isRefreshing}>
      Your company access could not be confirmed.
    </LoadError>
  ) : choosing ? (
    <Loading>{loadingMessage}</Loading>
  ) : (
    <CompanyContextNotice />
  );
}
