import type { ReactNode } from 'react';
import { useCompanyPageScope } from '../hooks/useCompanyPageScope';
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
  const { owner, currentOwner, scope, choosing, directory } = useCompanyPageScope();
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
