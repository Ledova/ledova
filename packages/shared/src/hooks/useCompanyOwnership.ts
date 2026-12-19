import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { PAGE_SIZE, READ_TIMING } from '../constants/api';
import { getClassOwnershipHolders, getCompanyOwnership, getRegisterClasses } from '../services/company-tokens';
import { failureStatus } from '../utils/errors';
import { guardedCall } from '../utils/guarded';
import { readEveryPage } from '../utils/pagination';
import { checkHolders, checkOverview } from '../utils/register-ownership';
import { useApiClient } from './useApiClient';
import type { OrderSubmissionOwner, OrderSubmissionSession } from './useSubmissionOwner';

export const REGISTER_QUERY_KEY = ['register'] as const;

export function registerKey(owner: OrderSubmissionOwner | null) {
  return [...REGISTER_QUERY_KEY, owner?.userUuid, owner?.ownerAccountUuid];
}

export function registerClassesKey(owner: OrderSubmissionOwner | null) {
  return [...registerKey(owner), 'classes'];
}

export function registerHoldersKey(owner: OrderSubmissionOwner) {
  return [...registerKey(owner), 'holders'];
}

export function useCompanyOwnership(
  owner: OrderSubmissionOwner,
  guard: () => void,
  companyUuid: string,
  enabled: boolean,
  place: { token: string; page: number; toFirstPage: () => void },
  session?: OrderSubmissionSession,
) {
  const apiClient = useApiClient();
  const client = useQueryClient();
  const config = () => ({ ...session?.requestConfig(), ledovaSubmissionGuard: guard });
  const classes = useQuery({
    queryKey: [...registerClassesKey(owner), 'company', companyUuid],
    enabled: enabled && !!companyUuid,
    queryFn: () =>
      readEveryPage(async (page) => {
        const response = await guardedCall(guard, () =>
          getRegisterClasses(apiClient, { page, company_uuid: companyUuid }, config()),
        );
        if (response.data.results.some((row) => row.companyUuid !== companyUuid))
          throw new Error('The share classes belong to another company.');
        return response;
      }),
    ...READ_TIMING,
  });
  const [unconfirmed, setUnconfirmed] = useState<string | null>(null);
  const handledDenial = useRef<unknown>(null);
  const listed = classes.data ?? [];
  const company = enabled && companyUuid ? { uuid: companyUuid } : undefined;
  const expected = listed.filter((item) => item.companyUuid === company?.uuid).map(({ uuid }) => uuid);
  const overview = useQuery({
    queryKey: [...registerHoldersKey(owner), 'ownership', company?.uuid, ...expected],
    enabled: !!company && classes.isSuccess && !classes.isFetching,
    queryFn: async () => {
      const { data } = await guardedCall(guard, () => getCompanyOwnership(apiClient, company!.uuid, config()));
      return checkOverview(data, company!.uuid, expected);
    },
    ...READ_TIMING,
  });
  const ready = classes.isSuccess && !classes.isFetching && overview.isSuccess && !overview.isFetching;
  const selected = ready ? overview.data.classes.find(({ uuid }) => uuid === place.token) : undefined;
  const held = !!company && unconfirmed === company.uuid;
  const holders = useQuery({
    queryKey: [
      ...registerHoldersKey(owner),
      'ownership-holders',
      company?.uuid,
      selected?.uuid,
      selected?.sequence,
      place.page,
    ],
    enabled: ready && !held && !!selected?.initialized && selected.issuedSupply !== null && selected.sequence !== null,
    queryFn: async () => {
      const { data } = await guardedCall(guard, () =>
        getClassOwnershipHolders(
          apiClient,
          selected!.uuid,
          { sequence: selected!.sequence!, page: place.page, page_size: PAGE_SIZE },
          config(),
        ),
      );
      return checkHolders(data, selected!, place.page);
    },
    placeholderData: (previous, query) => {
      const [from, token, sequence] = query?.queryKey.slice(-4, -1) ?? [];
      return from === company?.uuid && token === selected?.uuid && sequence === selected?.sequence
        ? previous
        : undefined;
    },
    ...READ_TIMING,
    retry: false,
  });
  const denied = [401, 403, 404].includes(failureStatus(holders.error) ?? 0);
  if (denied && company && !held) setUnconfirmed(company.uuid);
  useEffect(() => {
    if (failureStatus(holders.error) === 409) void overview.refetch();
    if (denied && company && handledDenial.current !== holders.error) {
      handledDenial.current = holders.error;
      void classes.refetch();
      void overview.refetch();
    }
  }, [holders.error, denied, company?.uuid]);
  return {
    classes,
    overview,
    scopeError: held || denied,
    recover: async () => {
      try {
        guard();
        const refreshed = await classes.refetch();
        if (!refreshed.isSuccess) return;
        if (!company) return;
        const snapshot = await overview.refetch();
        guard();
        if (!snapshot.isSuccess || snapshot.data.company !== company.uuid) return;
        await client.resetQueries({ queryKey: [...registerHoldersKey(owner), 'ownership-holders', company.uuid] });
        guard();
        if (failureStatus(holders.error) === 404 && place.page > 1) place.toFirstPage();
        setUnconfirmed(null);
      } catch {
        return;
      }
    },
    holders,
  };
}
