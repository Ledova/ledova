import { useEffect, useId, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { COMPANY_AUTHORITY_CAPABILITIES, canOpen } from '../constants';
import { getCompanies, getCompany } from '../services/companies';
import type { Company, CompanyListItem } from '../types';
import { readEveryPage } from '../utils/pagination';
import { createUserFriendlyError } from '../utils/errors';
import { AUTH_QUERY_KEY } from './useAuth';
import type { OrderSubmissionOwner, OrderSubmissionSession } from './useSubmissionOwner';
import { useSubmissionOwner } from './useSubmissionOwner';
import { USER_PREFERENCES_QUERY_KEY, useUserPreferences } from './useUserPreferences';
import { useApiClient } from './useApiClient';

const COMPANIES_QUERY_KEY = ['companies'] as const;
const COMPANY_QUERY_KEY = ['company'] as const;

export function ownCompaniesKey(owner: OrderSubmissionOwner | null) {
  return [...COMPANIES_QUERY_KEY, owner?.userUuid, owner?.ownerAccountUuid];
}

export function canAdministerCompany(company: Company | CompanyListItem) {
  const access = company.administrativeAccess;
  if (
    !access ||
    typeof access.draftSetup !== 'boolean' ||
    typeof company.isOwner !== 'boolean' ||
    !Array.isArray(access.capabilities) ||
    new Set(access.capabilities).size !== access.capabilities.length ||
    access.capabilities.some((value) => !COMPANY_AUTHORITY_CAPABILITIES.some((item) => item.value === value))
  )
    return false;
  return (access.draftSetup && company.isOwner && company.status === 'draft') || access.capabilities.includes('admin');
}

function canPersonallyAdministerCompany(company: Company | CompanyListItem) {
  return canAdministerCompany(company) && company.administrativeAccess.capabilities.includes('admin');
}

export function useCompanySelection({
  selectedUuid,
  session,
}: {
  selectedUuid?: string;
  session?: OrderSubmissionSession;
}) {
  const apiClient = useApiClient();
  const client = useQueryClient();
  const { owner, boundary } = useSubmissionOwner(session);
  const preferences = useUserPreferences();
  const id = useId();
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const scope = useRef({ owner, generation: 0 });
  if (scope.current.owner !== owner) scope.current = { owner, generation: scope.current.generation + 1 };
  const scopeKey = `${id}/${scope.current.generation}`;
  const [selection, setSelection] = useState<{ scope: string; uuid: string } | null>(null);
  const ownerBusiness = !!preferences.userAccount?.role && canOpen(preferences.userAccount.role, 'company');
  const enabled = !!owner && !preferences.isError;
  const readable = (item: Company | CompanyListItem) =>
    canAdministerCompany(item) || (ownerBusiness && item.isOwner === true);
  const ownerGuard = () => {
    if (
      !mounted.current ||
      !owner ||
      boundary.get() !== owner ||
      client.getQueryState(USER_PREFERENCES_QUERY_KEY)?.status !== 'success'
    )
      throw createUserFriendlyError('Your signed-in account changed. Reopen company information.');
  };
  const companiesKey = [...ownCompaniesKey(owner), scopeKey];
  const companies = useQuery({
    queryKey: companiesKey,
    enabled,
    queryFn: async ({ signal }) => {
      const rows = await readEveryPage(async (page) => {
        ownerGuard();
        const result = await getCompanies(apiClient, page, {
          ...session?.requestConfig(),
          signal,
          ledovaSubmissionGuard: ownerGuard,
        });
        ownerGuard();
        return result;
      });
      const seen = new Set<string>();
      for (const item of rows) {
        if (!item.uuid || seen.has(item.uuid))
          throw createUserFriendlyError('The company list could not be confirmed.');
        seen.add(item.uuid);
      }
      return rows;
    },
  });
  const choices = enabled ? (companies.data ?? []).filter(readable) : [];
  const selected = selection?.scope === scopeKey ? selection.uuid : undefined;
  const initial = selected === undefined && companies.isSuccess && choices.length === 1 ? choices[0]!.uuid : '';
  const uuid = selectedUuid ?? selected ?? initial;
  const selectedCompany = choices.find((item) => item.uuid === uuid);
  const companyUuid = selectedCompany?.uuid;
  const selectedRef = useRef(companyUuid);
  selectedRef.current = companyUuid;
  useEffect(() => {
    if (enabled && companies.isSuccess && selection?.scope !== scopeKey)
      setSelection({ scope: scopeKey, uuid: initial });
  }, [companies.isSuccess, enabled, initial, scopeKey, selection?.scope]);
  const companyKey = [...COMPANY_QUERY_KEY, companyUuid, owner?.userUuid, owner?.ownerAccountUuid, scopeKey];
  const detail = useQuery({
    queryKey: companyKey,
    enabled: enabled && !!companyUuid && !companies.isError,
    queryFn: async ({ signal }) => {
      const guard = () => {
        ownerGuard();
        if (selectedRef.current !== companyUuid) throw createUserFriendlyError('The selected company changed.');
      };
      guard();
      const { data } = await getCompany(apiClient, companyUuid!, {
        ...session?.requestConfig(),
        signal,
        ledovaSubmissionGuard: guard,
      });
      guard();
      if (data.uuid !== companyUuid || !readable(data))
        throw createUserFriendlyError('The company information or your authority changed. Refresh before continuing.');
      return data;
    },
  });
  const error = preferences.error || companies.error || (companyUuid ? detail.error : null);
  const administration =
    !!detail.data && !!selectedCompany && canAdministerCompany(detail.data) && canAdministerCompany(selectedCompany);
  const personalAdministration =
    !!detail.data &&
    !!selectedCompany &&
    canPersonallyAdministerCompany(detail.data) &&
    canPersonallyAdministerCompany(selectedCompany);
  const company =
    !error && enabled && companyUuid && detail.data
      ? {
          ...detail.data,
          isOwner: detail.data.isOwner === true && selectedCompany?.isOwner === true,
          ...(!administration && {
            administrativeAccess:
              selectedCompany && !canAdministerCompany(selectedCompany)
                ? selectedCompany.administrativeAccess
                : detail.data.administrativeAccess,
            email: null,
            primaryContact: null,
          }),
        }
      : null;
  const isRefreshing = preferences.isFetching || companies.isFetching || detail.isFetching;
  const assertCurrent = (targetUuid: string, mode: 'admin' | 'personal' = 'admin') => {
    ownerGuard();
    const current = client.getQueryData<Company>(companyKey);
    const list = client.getQueryData<CompanyListItem[]>(companiesKey);
    const listed = list?.find((item) => item.uuid === targetUuid);
    const allowed = mode === 'personal' ? canPersonallyAdministerCompany : canAdministerCompany;
    for (const key of [AUTH_QUERY_KEY, USER_PREFERENCES_QUERY_KEY, companiesKey, companyKey]) {
      const state = client.getQueryState(key);
      if (state?.status !== 'success' || state.fetchStatus !== 'idle')
        throw createUserFriendlyError('Refresh company information before continuing.');
    }
    if (
      selectedRef.current !== targetUuid ||
      current?.uuid !== targetUuid ||
      !listed ||
      !allowed(current) ||
      !allowed(listed)
    )
      throw createUserFriendlyError('Your company or authority changed. Reopen this action.');
  };
  return {
    owner,
    company,
    companyUuid,
    scopeKey,
    canAdmin: !!company && !isRefreshing && administration,
    canPersonalAdmin: !!company && !isRefreshing && personalAdministration,
    companyKey,
    assertCurrent,
    requestConfig: (targetUuid: string) => ({
      ...session?.requestConfig(),
      ledovaSubmissionGuard: () => assertCurrent(targetUuid),
    }),
    isLoading: enabled && (companies.isPending || (!!companyUuid && detail.isPending)),
    isRefreshing,
    error,
    refetch: () =>
      Promise.all([
        ...(preferences.isError ? [preferences.refetch()] : []),
        companies.refetch(),
        ...(companyUuid ? [detail.refetch()] : []),
      ]),
  };
}
