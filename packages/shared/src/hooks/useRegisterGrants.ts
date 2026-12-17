import { useEffect, useRef, useState } from 'react';
import { getRegisterGrants } from '../services/register-grants';
import { registerRows } from '../utils/register-rows';
import { useGuardedPagesQuery } from './useGuardedPagesQuery';
import { registerKey } from './useCompanyOwnership';
import type { OrderSubmissionOwner, OrderSubmissionSession } from './useSubmissionOwner';

export function grantsKey(owner: OrderSubmissionOwner, token: string) {
  return [...registerKey(owner), 'grants', token];
}

export function usePreparedGrant(fetching: boolean) {
  const [prepared, setPrepared] = useState('');
  const pending = useRef('');
  useEffect(() => {
    if (!fetching && pending.current === prepared) pending.current = '';
  }, [prepared, fetching]);
  const record = (uuid: string) => {
    pending.current = uuid;
    setPrepared(uuid);
  };
  const review = (open: () => void) => {
    if (!prepared || fetching || pending.current !== prepared) return;
    pending.current = '';
    open();
  };
  return { prepared, record, review };
}

export function useRegisterGrants(
  owner: OrderSubmissionOwner,
  company: string,
  token: string,
  guard: () => void,
  enabled = true,
  session?: OrderSubmissionSession,
) {
  return useGuardedPagesQuery({
    queryKey: grantsKey(owner, token),
    enabled,
    guard,
    session,
    read: (apiClient, page, config) => getRegisterGrants(apiClient, { token, page }, config),
    transform: (grants) =>
      registerRows(
        grants,
        (grant) => grant.token === token && grant.company === company,
        'The grants do not belong to this share class.',
        'none',
      ),
  });
}
