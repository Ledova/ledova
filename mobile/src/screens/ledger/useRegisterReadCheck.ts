import { useLayoutEffect, useMemo, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  hasCurrentRegisterReadAuthority,
  ownAppointmentsKey,
  useOwnAppointments,
  type OrderSubmissionOwner,
  type OwnCompanyAppointment,
} from '@ledova/shared';
import { orderSubmissionSession } from '../../services/orderSubmissions';

export function useRegisterReadCheck(
  owner: OrderSubmissionOwner,
  company: string,
  guard: () => void,
  accountGuard: () => void,
  sourceReady: boolean,
) {
  const client = useQueryClient();
  const source = useRef(sourceReady);
  useLayoutEffect(() => {
    source.current = sourceReady;
  }, [sourceReady]);
  const appointments = useOwnAppointments(owner, accountGuard, { session: orderSubmissionSession });
  const readable = appointments.isSuccess && hasCurrentRegisterReadAuthority(appointments.data, company);
  const check = useMemo(
    () => () => {
      guard();
      const state = client.getQueryState<OwnCompanyAppointment[]>(ownAppointmentsKey(owner));
      if (
        !source.current ||
        state?.status !== 'success' ||
        state.fetchStatus !== 'idle' ||
        !hasCurrentRegisterReadAuthority(state.data ?? [], company)
      )
        throw new Error('Refresh the register and your current company appointment.');
    },
    [client, owner, company, guard],
  );
  return { appointments, readable, check };
}
