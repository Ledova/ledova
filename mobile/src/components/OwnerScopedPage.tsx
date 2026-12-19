import type { ReactNode } from 'react';
import { useSubmissionOwner } from '@ledova/shared';
import type { OwnerProps } from '../hooks/useOwnerGuard';
import { orderSubmissionSession } from '../services/orderSubmissions';
import { AccountCheck } from './AccountCheck';
import { Page } from './Page';

export function OwnerScopedPage({
  testID,
  title,
  keySuffix,
  children,
}: {
  testID?: string;
  title: string;
  keySuffix?: string;
  children: (scope: OwnerProps & { key: string }) => ReactNode;
}) {
  const { owner, boundary } = useSubmissionOwner(orderSubmissionSession);
  if (!owner)
    return (
      <Page testID={testID} title={title}>
        <AccountCheck />
      </Page>
    );
  const key = `${owner.userUuid}/${owner.ownerAccountUuid}/${orderSubmissionSession.getEpoch()}`;
  return children({
    key: keySuffix === undefined ? key : `${key}/${keySuffix}`,
    owner,
    currentOwner: boundary.get,
  });
}
