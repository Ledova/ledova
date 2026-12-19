import { useLayoutEffect, useMemo, useRef } from 'react';
import { useQuery, type QueryClient, type QueryKey, type QueryState } from '@tanstack/react-query';
import type { AxiosInstance } from 'axios';
import { READ_TIMING } from '../constants/api';
import { getOwnCompanyAppointments } from '../services/company-authority';
import type { OwnCompanyAppointment } from '../types';
import { readGuardedPages } from '../utils/pagination';
import { hasCurrentRegisterReadAuthority } from '../utils/register-commands';
import { useApiClient } from './useApiClient';
import { useMountedLayoutRef } from './useMountedLayoutRef';
import type { OrderSubmissionOwner, OrderSubmissionSession } from './useSubmissionOwner';

export const OWN_APPOINTMENTS_QUERY_KEY = ['company-appointments'] as const;

export function ownAppointmentsKey(owner: OrderSubmissionOwner) {
  return [...OWN_APPOINTMENTS_QUERY_KEY, owner.userUuid, owner.ownerAccountUuid];
}

export function cachedAppointments(client: QueryClient, owner: OrderSubmissionOwner) {
  return client.getQueryData<OwnCompanyAppointment[]>(ownAppointmentsKey(owner)) ?? [];
}

export function queryReady(client: QueryClient, key: QueryKey) {
  const state = client.getQueryState(key);
  return state?.status === 'success' && state.fetchStatus === 'idle';
}

export function readOwnAppointments(apiClient: AxiosInstance, guard: () => void, session?: OrderSubmissionSession) {
  return readGuardedPages(guard, (page, config) => getOwnCompanyAppointments(apiClient, page, config), session);
}

export function confirmedRegisterRead(state: QueryState<OwnCompanyAppointment[]> | undefined, company: string) {
  return (
    state?.status === 'success' &&
    state.fetchStatus === 'idle' &&
    hasCurrentRegisterReadAuthority(state.data ?? [], company)
  );
}

export async function refetchCurrentRegisterRead(client: QueryClient, owner: OrderSubmissionOwner, company: string) {
  await client.refetchQueries({ queryKey: ownAppointmentsKey(owner), exact: true });
  const state = client.getQueryState<OwnCompanyAppointment[]>(ownAppointmentsKey(owner));
  return state?.status === 'success' && hasCurrentRegisterReadAuthority(state.data ?? [], company);
}

export function useOwnAppointments(
  owner: OrderSubmissionOwner,
  guard: () => void,
  policy: {
    queryKey?: readonly unknown[];
    enabled?: boolean;
    timing?: Partial<Pick<typeof READ_TIMING, 'staleTime' | 'gcTime'>>;
    passive?: boolean;
    session?: OrderSubmissionSession;
  } = {},
) {
  const apiClient = useApiClient();
  return useQuery({
    queryKey: policy.queryKey ?? ownAppointmentsKey(owner),
    queryFn: () => readOwnAppointments(apiClient, guard, policy.session),
    ...(policy.timing ?? READ_TIMING),
    refetchOnWindowFocus: READ_TIMING.refetchOnWindowFocus,
    refetchOnReconnect: READ_TIMING.refetchOnReconnect,
    ...(policy.passive ? { refetchOnMount: false, retryOnMount: false, retry: false } : {}),
    ...(policy.enabled === undefined ? {} : { enabled: policy.enabled }),
  });
}

export function useLiveRegisterRead(
  appointments: { isSuccess: boolean; data?: OwnCompanyAppointment[] },
  guard: () => void,
  company: string,
  closedMessage: string,
) {
  const latestRef = useRef<OwnCompanyAppointment[]>([]);
  useLayoutEffect(() => {
    latestRef.current = appointments.isSuccess ? (appointments.data ?? []) : [];
  }, [appointments.isSuccess, appointments.data]);
  const live = useMountedLayoutRef();
  const readable = appointments.isSuccess && hasCurrentRegisterReadAuthority(appointments.data ?? [], company);
  const check = useMemo(
    () => () => {
      guard();
      if (!live.current) throw new Error(closedMessage);
      if (!hasCurrentRegisterReadAuthority(latestRef.current, company))
        throw new Error('A current company register appointment is required.');
    },
    [guard, company, closedMessage],
  );
  return { check, latestRef, live, readable };
}
