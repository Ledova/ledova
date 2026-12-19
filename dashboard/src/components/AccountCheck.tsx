import type { ComponentProps } from 'react';
import { useAccountCheck } from '@ledova/shared';
import { LoadError, Loading } from './Ledger';
import { Page } from './Page';

export function AccountCheck() {
  const { isLoading, retry } = useAccountCheck();
  return isLoading ? (
    <Loading>Loading your account…</Loading>
  ) : (
    <LoadError retry={retry}>Your account could not be loaded.</LoadError>
  );
}

export function AccountPage(props: ComponentProps<typeof Page>) {
  return (
    <Page {...props}>
      <AccountCheck />
    </Page>
  );
}
