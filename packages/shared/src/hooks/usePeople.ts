import { useQuery } from '@tanstack/react-query';
import type { AxiosInstance } from 'axios';
import { READ_TIMING } from '../constants/api';
import { getCompanyPeople } from '../services/register-people';
import { getRegisterTransferMembers } from '../services/register-transfers';
import type { RegisterTransferMember } from '../types';
import { guardedCall } from '../utils/guarded';
import { isRegisterImportMembers } from '../utils/register-imports';
import { useApiClient } from './useApiClient';
import { registerKey } from './useCompanyOwnership';
import type { OrderSubmissionOwner, OrderSubmissionSession } from './useSubmissionOwner';

export function allPeopleKey(owner: OrderSubmissionOwner) {
  return [...registerKey(owner), 'people'];
}

export function companyPeopleKey(owner: OrderSubmissionOwner, company: string) {
  return [...allPeopleKey(owner), 'company', company];
}

export function useCompanyPeople<T = RegisterTransferMember[]>(
  owner: OrderSubmissionOwner,
  company: string,
  guard: () => void,
  enabled: boolean,
  session?: OrderSubmissionSession,
  select?: (members: RegisterTransferMember[]) => T,
) {
  const apiClient = useApiClient();
  return useQuery({
    queryKey: companyPeopleKey(owner, company),
    enabled,
    queryFn: async () => {
      const { data } = await guardedCall(guard, () =>
        getCompanyPeople(apiClient, company, { ...session?.requestConfig(), ledovaSubmissionGuard: guard }),
      );
      return data.members;
    },
    select,
    ...READ_TIMING,
    refetchOnMount: 'always',
  });
}

export function peopleKey(owner: OrderSubmissionOwner, token: string) {
  return [...allPeopleKey(owner), token];
}

export async function readPeople(
  apiClient: AxiosInstance,
  token: string,
  guard: () => void,
  session?: OrderSubmissionSession,
) {
  const { data } = await guardedCall(guard, () =>
    getRegisterTransferMembers(apiClient, token, { ...session?.requestConfig(), ledovaSubmissionGuard: guard }),
  );
  if (!isRegisterImportMembers(data))
    throw new Error('The company shareholder and award recipient choices could not be confirmed.');
  return data;
}

export function usePeople(
  owner: OrderSubmissionOwner,
  token: string,
  guard: () => void,
  enabled = true,
  session?: OrderSubmissionSession,
) {
  const apiClient = useApiClient();
  return useQuery({
    queryKey: peopleKey(owner, token),
    enabled,
    queryFn: () => readPeople(apiClient, token, guard, session),
    ...READ_TIMING,
  });
}
