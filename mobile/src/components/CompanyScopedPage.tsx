import type { ReactNode } from 'react';
import { useSubmissionOwner, useUserPreferences } from '@ledova/shared';
import { useMemberRecordsState } from '../contexts';
import { useRetainedScope } from '../hooks/useRetainedScope';
import type { OwnerProps } from '../hooks/useOwnerGuard';
import { orderSubmissionSession } from '../services/orderSubmissions';
import { Page } from './Page';
import { CompanyAccessNotice } from './RegisterAccess';

export type CompanyPageProps = OwnerProps & {
  company: string;
  available: boolean;
};

type CompanyScopeProps = CompanyPageProps & { key: string };

export function CompanyScopedPage({
  testID,
  title,
  lede,
  loadingMessage,
  children,
}: {
  testID?: string;
  title: string;
  lede?: string;
  loadingMessage?: string;
  children: (scope: CompanyScopeProps) => ReactNode;
}) {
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
  if (owner && scope.scope)
    return children({
      key: `${owner.userUuid}/${owner.ownerAccountUuid}/${orderSubmissionSession.getEpoch()}/${scope.scope}`,
      owner,
      currentOwner,
      company: scope.scope,
      available: scope.available,
    });
  return (
    <Page testID={testID} title={title} lede={lede}>
      <CompanyAccessNotice
        accountReady={!!owner}
        directory={directory}
        choosing={choosing}
        loadingMessage={loadingMessage}
      />
    </Page>
  );
}
