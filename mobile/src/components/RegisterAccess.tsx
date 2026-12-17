import { useUserPreferences, type OrderSubmissionOwner } from '@ledova/shared';
import { AccountCheck } from './AccountCheck';
import { CompanyContextNotice } from './CompanyContextNotice';
import { LoadError, Loading } from './Ledger';
import { useMemberRecordsState } from '../contexts';
import type { useCompanyRegisters } from '../hooks/useCompanyRegisters';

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

export function RegisterUnavailable({
  owner,
  available,
  source,
}: {
  owner: OrderSubmissionOwner;
  available: boolean;
  source: ReturnType<typeof useCompanyRegisters>;
}) {
  return !available ? (
    <RegisterAccess owner={owner} />
  ) : source.accountError ? (
    <LoadError retry={source.retryAccount} busy={source.isRefreshing}>
      Your account could not be loaded.
    </LoadError>
  ) : source.hasError || source.invalid ? (
    <LoadError retry={source.retry} busy={source.isRefreshing}>
      The register could not be loaded.
    </LoadError>
  ) : (
    <Loading>Loading the register…</Loading>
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
