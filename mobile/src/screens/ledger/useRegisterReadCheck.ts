import { useMemo } from 'react';
import { useQueryClient, type QueryClient, type QueryKey } from '@tanstack/react-query';
import {
  confirmedRegisterRead,
  hasCurrentRegisterReadAuthority,
  ownAppointmentsKey,
  useLatestRef,
  useOwnAppointments,
  type OrderSubmissionOwner,
  type OwnCompanyAppointment,
} from '@ledova/shared';
import { orderSubmissionSession } from '../../services/orderSubmissions';

export function settledQueryGuard(guard: () => void, client: QueryClient, key: QueryKey, noun: string) {
  return () => {
    guard();
    const state = client.getQueryState(key);
    if (state?.status !== 'success' || state.fetchStatus !== 'idle')
      throw new Error(`Refresh the ${noun} before continuing.`);
  };
}

export function useRegisterReadCheck(
  owner: OrderSubmissionOwner,
  company: string,
  guard: () => void,
  accountGuard: () => void,
  sourceReady: boolean,
) {
  const client = useQueryClient();
  const source = useLatestRef(sourceReady);
  const appointments = useOwnAppointments(owner, accountGuard, { session: orderSubmissionSession });
  const readable = appointments.isSuccess && hasCurrentRegisterReadAuthority(appointments.data, company);
  const check = useMemo(
    () => () => {
      guard();
      const state = client.getQueryState<OwnCompanyAppointment[]>(ownAppointmentsKey(owner));
      if (!source.current || !confirmedRegisterRead(state, company))
        throw new Error('Refresh the register and your current company appointment.');
    },
    [client, owner, company, guard],
  );
  return { appointments, readable, check };
}
