import {
  getRegisterAward,
  getRegisterAwardEnds,
  getRegisterAwardVestingReversals,
  getRegisterAwardVestings,
  getRegisterAwards,
} from '../services/register-awards';
import { useQuery, type QueryClient } from '@tanstack/react-query';
import { useGuardedPagesQuery } from './useGuardedPagesQuery';
import { READ_TIMING } from '../constants/api';
import { useApiClient } from './useApiClient';
import { registerKey } from './useCompanyOwnership';
import { grantsKey } from './useRegisterGrants';
import { allPeopleKey } from './usePeople';
import type { OrderSubmissionOwner, OrderSubmissionSession } from './useSubmissionOwner';
import {
  hasValidRegisterAwardEnd,
  hasValidRegisterAwardTotals,
  hasValidRegisterAwardVestingReversal,
} from '../utils/register-award-validation';
import { guardedCall } from '../utils/guarded';
import { registerRows } from '../utils/register-rows';

export function awardsKey(owner: OrderSubmissionOwner, token: string) {
  return [...registerKey(owner), 'awards', token];
}

export function companyAwardsKey(owner: OrderSubmissionOwner, company: string) {
  return [...registerKey(owner), 'awards', 'company', company];
}

export function invalidateAwardQueries(
  client: QueryClient,
  owner: OrderSubmissionOwner,
  company: string,
  token: string,
) {
  return Promise.all([
    client.invalidateQueries({ queryKey: awardsKey(owner, token), exact: true }),
    client.invalidateQueries({ queryKey: companyAwardsKey(owner, company) }),
    client.invalidateQueries({ queryKey: grantsKey(owner, token) }),
    client.invalidateQueries({ queryKey: allPeopleKey(owner) }),
    client.invalidateQueries({ queryKey: [...registerKey(owner), 'invitation-awards', company] }),
    client.invalidateQueries({ queryKey: [...registerKey(owner), 'member-awards', company] }),
  ]);
}

export function invalidateAwardSectionQueries(
  client: QueryClient,
  owner: OrderSubmissionOwner,
  company: string,
  token: string,
) {
  return Promise.all([
    token && client.invalidateQueries({ queryKey: companyAwardsKey(owner, company) }),
    token &&
      client.invalidateQueries({
        queryKey: awardsKey(owner, token),
        predicate: ({ queryKey }) => queryKey.length > awardsKey(owner, token).length,
      }),
    client.invalidateQueries({ queryKey: allPeopleKey(owner) }),
    client.invalidateQueries({ queryKey: [...registerKey(owner), 'invitation-awards', company] }),
    client.invalidateQueries({ queryKey: [...registerKey(owner), 'member-awards', company] }),
  ]);
}

export function awardVestingsKey(owner: OrderSubmissionOwner, award: string) {
  return [...registerKey(owner), 'award-vestings', award];
}

export function awardEndsKey(owner: OrderSubmissionOwner, award: string) {
  return [...registerKey(owner), 'award-ends', award];
}

export function awardVestingReversalsKey(owner: OrderSubmissionOwner, award: string) {
  return [...registerKey(owner), 'award-vesting-reversals', award];
}

export function useRegisterAwards(
  owner: OrderSubmissionOwner,
  company: string,
  tokens: string[],
  guard: () => void,
  enabled = true,
  session?: OrderSubmissionSession,
) {
  const token = tokens.length === 1 ? tokens[0] : undefined;
  const queryKey = token ? awardsKey(owner, token) : [...companyAwardsKey(owner, company), tokens];
  const query = useGuardedPagesQuery({
    queryKey,
    enabled: enabled && tokens.length > 0,
    guard,
    session,
    read: (apiClient, page, config) => getRegisterAwards(apiClient, { company, token, page }, config),
    transform: (rows) =>
      registerRows(
        rows,
        (row) => row.company === company && tokens.includes(row.token) && hasValidRegisterAwardTotals(row),
        'The awards do not match the selected classes or have inconsistent quantities.',
      ),
  });
  return { ...query, queryKey };
}

export function useRegisterAward(
  owner: OrderSubmissionOwner,
  company: string,
  token: string,
  uuid: string,
  guard: () => void,
  enabled = true,
  session?: OrderSubmissionSession,
) {
  const apiClient = useApiClient();
  return useQuery({
    queryKey: [...awardsKey(owner, token), uuid],
    enabled: enabled && !!uuid && !!company,
    queryFn: async () => {
      const { data } = await guardedCall(guard, () =>
        getRegisterAward(apiClient, uuid, { ...session?.requestConfig(), ledovaSubmissionGuard: guard }),
      );
      if (data.uuid !== uuid || data.company !== company || data.token !== token || !hasValidRegisterAwardTotals(data))
        throw new Error('The award does not match this company and share class.');
      return data;
    },
    ...READ_TIMING,
  });
}

export function useRegisterAwardVestings(
  owner: OrderSubmissionOwner,
  company: string,
  award: string,
  guard: () => void,
  session?: OrderSubmissionSession,
) {
  return useGuardedPagesQuery({
    queryKey: awardVestingsKey(owner, award),
    guard,
    session,
    read: (apiClient, page, config) => getRegisterAwardVestings(apiClient, { company, award, page }, config),
    transform: (rows) =>
      registerRows(
        rows,
        (row) => row.company === company && row.award === award && /^[1-9]\d*$/.test(row.shares),
        'The vesting events do not belong to this award.',
      ),
  });
}

export function useRegisterAwardEnds(
  owner: OrderSubmissionOwner,
  company: string,
  award: string,
  guard: () => void,
  session?: OrderSubmissionSession,
) {
  return useGuardedPagesQuery({
    queryKey: awardEndsKey(owner, award),
    guard,
    session,
    read: (apiClient, page, config) => getRegisterAwardEnds(apiClient, { company, award, page }, config),
    transform: (rows) =>
      registerRows(
        rows,
        (row) => row.company === company && row.award === award && hasValidRegisterAwardEnd(row),
        'The entitlement changes do not belong to this award.',
      ),
  });
}

export function useRegisterAwardVestingReversals(
  owner: OrderSubmissionOwner,
  company: string,
  award: string,
  guard: () => void,
  session?: OrderSubmissionSession,
) {
  return useGuardedPagesQuery({
    queryKey: awardVestingReversalsKey(owner, award),
    guard,
    session,
    read: (apiClient, page, config) => getRegisterAwardVestingReversals(apiClient, { company, award, page }, config),
    transform: (rows) =>
      registerRows(
        rows,
        (row) => row.company === company && row.award === award && hasValidRegisterAwardVestingReversal(row),
        'The vesting corrections do not belong to this award.',
      ),
  });
}
