import { useQuery, useQueryClient } from '@tanstack/react-query';
import { READ_TIMING } from '../constants/api';
import { getCompanies } from '../services/companies';
import { getOwnMemberRecords } from '../services/member-access';
import type { OwnMemberRecord } from '../types';
import { readEveryPage } from '../utils/pagination';
import { memberLabel } from '../utils/memberOwnership';
import { hasCurrentRegisterReadAuthority, registerSteps } from '../utils/register-commands';
import { useApiClient } from './useApiClient';
import { canAdministerCompany, ownCompaniesKey } from './useCompanySelection';
import { ownMemberRecordsKey } from './useMemberRecords';
import { OWN_APPOINTMENTS_QUERY_KEY, ownAppointmentsKey, useOwnAppointments } from './useOwnAppointments';
import { useSubmissionOwner } from './useSubmissionOwner';
import type { OrderSubmissionOwner, OrderSubmissionSession } from './useSubmissionOwner';
import { USER_PREFERENCES_QUERY_KEY, useUserPreferences } from './useUserPreferences';

export interface OwnershipCompany {
  uuid: string;
  name: string;
  memberUuids: string[];
  canReadRegister: boolean;
  registerViewer?: boolean;
  canManage: boolean;
  isOwner: boolean;
  status?: string;
}

export function ownershipLabel(company: OwnershipCompany, record?: OwnMemberRecord) {
  const access = company.canManage
    ? 'Company administrator'
    : company.registerViewer
      ? 'Register viewer'
      : company.canReadRegister
        ? 'Register access'
        : null;
  const member = record ? memberLabel(record) : company.memberUuids.length ? 'Member' : null;
  return [access, member].filter(Boolean).join(' · ');
}

export function ownershipCompaniesKey(owner: OrderSubmissionOwner | null) {
  return [...ownCompaniesKey(owner), 'ownership-browser'];
}

function confirmedMemberRows(rows: OwnMemberRecord[]) {
  return (
    new Set(rows.map(({ uuid }) => uuid)).size === rows.length &&
    new Set(rows.map((row) => row.company.uuid)).size === rows.length &&
    rows.every((row) => row.uuid && row.member && row.company.uuid && row.identitySource === 'company_recorded')
  );
}

export function useOwnershipCompanies(session?: OrderSubmissionSession) {
  const apiClient = useApiClient();
  const { owner, boundary } = useSubmissionOwner(session);
  const preferences = useUserPreferences();
  const client = useQueryClient();
  const known = !!owner && !!preferences.preferences && !preferences.isError;
  const ready = known && !preferences.isFetching;
  const guard = () => {
    const current = client.getQueryState(USER_PREFERENCES_QUERY_KEY);
    if (!owner || boundary.get() !== owner || current?.status !== 'success' || current.fetchStatus !== 'idle')
      throw new Error('Your signed-in account changed. Reopen your companies.');
  };
  const companyRows = useQuery({
    queryKey: ownershipCompaniesKey(owner),
    enabled: ready,
    queryFn: async ({ signal }) => {
      const rows = await readEveryPage(async (page) => {
        guard();
        const result = await getCompanies(apiClient, page, {
          ...session?.requestConfig(),
          signal,
          ledovaSubmissionGuard: guard,
        });
        guard();
        return result;
      });
      if (new Set(rows.map(({ uuid }) => uuid)).size !== rows.length || rows.some(({ uuid }) => !uuid))
        throw new Error('Your company list could not be confirmed.');
      return rows;
    },
    ...READ_TIMING,
  });
  const appointments = useOwnAppointments(owner!, guard, {
    queryKey: owner ? ownAppointmentsKey(owner) : [...OWN_APPOINTMENTS_QUERY_KEY, null],
    enabled: ready,
    session,
  });
  const memberRows = useQuery({
    queryKey: ownMemberRecordsKey(owner, session?.getEpoch() ?? 0),
    enabled: ready,
    queryFn: async ({ signal }) => {
      const rows = await readEveryPage(async (page) => {
        guard();
        const result = await getOwnMemberRecords(apiClient, page, {
          ...session?.requestConfig(),
          signal,
          ledovaSubmissionGuard: guard,
        });
        guard();
        return result;
      });
      if (!confirmedMemberRows(rows)) throw new Error('Your member associations could not be confirmed.');
      return rows;
    },
    ...READ_TIMING,
  });
  const isRefreshing = [companyRows, appointments, memberRows].some((read) => read.fetchStatus !== 'idle');
  const hasError =
    preferences.isError ||
    companyRows.isError ||
    appointments.isError ||
    memberRows.isError ||
    (memberRows.isSuccess && !confirmedMemberRows(memberRows.data));
  const confirmed = known && !hasError && companyRows.isSuccess && appointments.isSuccess && memberRows.isSuccess;
  const companies = new Map<string, OwnershipCompany>();
  const members: OwnMemberRecord[] = confirmed ? memberRows.data : [];
  if (confirmed) {
    const registerAccess = (uuid: string) => {
      const canReadRegister = hasCurrentRegisterReadAuthority(appointments.data, uuid);
      if (!canReadRegister) return { canReadRegister };
      const steps = registerSteps(appointments.data, uuid);
      return { canReadRegister, registerViewer: !steps.prepare && !steps.approve && !steps.apply };
    };
    for (const company of companyRows.data) {
      companies.set(company.uuid, {
        uuid: company.uuid,
        name: company.name,
        memberUuids: [],
        ...registerAccess(company.uuid),
        canManage: canAdministerCompany(company),
        isOwner: company.isOwner === true,
        status: company.status,
      });
    }
    for (const appointment of appointments.data) {
      if (!appointment.isEffective || appointment.status !== 'active' || appointment.revokedAt) continue;
      if (!companies.has(appointment.company))
        companies.set(appointment.company, {
          uuid: appointment.company,
          name: appointment.companyName,
          memberUuids: [],
          ...registerAccess(appointment.company),
          canManage: appointment.capabilities.includes('admin'),
          isOwner: false,
          status: appointment.companyStatus,
        });
    }
    for (const member of members) {
      const company = companies.get(member.company.uuid) ?? {
        uuid: member.company.uuid,
        name: member.company.name,
        memberUuids: [],
        canReadRegister: false,
        canManage: false,
        isOwner: false,
      };
      company.memberUuids.push(member.uuid);
      companies.set(company.uuid, company);
    }
  }
  return {
    owner,
    companies: [...companies.values()].sort((left, right) => left.name.localeCompare(right.name)),
    members,
    isLoading:
      preferences.isLoading || (!!owner && (companyRows.isPending || appointments.isPending || memberRows.isPending)),
    hasError,
    isRefreshing,
    retry: async () => {
      const refreshed = await preferences.refetch();
      if (refreshed.isError || !owner || boundary.get() !== owner) return;
      await Promise.all([companyRows.refetch(), appointments.refetch(), memberRows.refetch()]);
    },
  };
}
