import { useAccountCheck } from '@ledova/shared';
import { LoadError, Loading } from './Ledger';

export function AccountCheck() {
  const { isLoading, retry } = useAccountCheck();
  return isLoading ? (
    <Loading>Loading your account…</Loading>
  ) : (
    <LoadError retry={retry}>Your account could not be loaded.</LoadError>
  );
}
