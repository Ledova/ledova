import { useMemo } from 'react';
import { useQueryClient } from '@tanstack/react-query';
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
