import { hasCurrentRegisterReadAuthority, registerSteps } from '../utils/register-commands';
import type { OrderSubmissionOwner } from './useSubmissionOwner';
import { useOwnAppointments } from './useOwnAppointments';

export function useRegisterSectionReadiness(
  owner: OrderSubmissionOwner,
  guard: () => void,
  company: string,
  visible = true,
) {
  const appointments = useOwnAppointments(owner, guard);
  const steps = appointments.isSuccess ? registerSteps(appointments.data, company) : null;
  const readable = (query?: { isSuccess: boolean; fetchStatus: string }) =>
    visible &&
    (!query || (query.isSuccess && query.fetchStatus === 'idle')) &&
    appointments.isSuccess &&
    appointments.fetchStatus === 'idle' &&
    hasCurrentRegisterReadAuthority(appointments.data, company);
  return { appointments, steps, readable };
}
