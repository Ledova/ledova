import type { ReactNode } from 'react';
import { useRetainedCompanyScope, type RetainedCompanyScopeProps } from '../hooks/useRetainedCompanyScope';
import { orderSubmissionSession } from '../services/orderSubmissions';
import { Page } from './Page';
import { RegisterAccess } from './RegisterAccess';

export function RetainedCompanyScopedPage({
  company,
  requested,
  keySuffix,
  testID,
  title,
  lede,
  children,
}: {
  company: string;
  requested: string;
  keySuffix?: string;
  testID?: string;
  title: string;
  lede?: string;
  children: (scope: RetainedCompanyScopeProps & { key: string }) => ReactNode;
}) {
  const { owner, scope, accountOwner } = useRetainedCompanyScope(company, requested);
  if (owner && scope.scope !== undefined) {
    const key = `${owner.userUuid}/${owner.ownerAccountUuid}/${orderSubmissionSession.getEpoch()}`;
    return children({
      key: `${key}/${keySuffix ?? scope.scope}`,
      owner,
      currentOwner: scope.currentOwner,
      accountOwner,
      available: scope.available,
      company,
    });
  }
  return (
    <Page testID={testID} title={title} lede={lede}>
      <RegisterAccess owner={owner} />
    </Page>
  );
}
