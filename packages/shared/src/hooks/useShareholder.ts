import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { AxiosInstance } from 'axios';
import { READ_TIMING } from '../constants/api';
import { getRegisterAwards } from '../services/register-awards';
import { getRegisterEntries } from '../services/register-entries';
import type { OwnCompanyAppointment } from '../types';
import { firstOfEach, readEveryPage } from '../utils/pagination';
import { hasValidRegisterAwardTotals } from '../utils/register-awards';
import {
  appointmentForParticularsEdit,
  appointmentForRegisterStep,
  hasCurrentRegisterReadAuthority,
} from '../utils/register-commands';
import { useApiClient } from './useApiClient';
import { registerClassesKey, registerKey } from './useCompanyOwnership';
import { ownAppointmentsKey, useOwnAppointments } from './useOwnAppointments';
import { usePeople } from './usePeople';
import { useRegisterClasses } from './useRegisterClasses';
import { registersKey, useRegisters } from './useRegisters';
import type { OrderSubmissionOwner, OrderSubmissionSession } from './useSubmissionOwner';
import { USER_PREFERENCES_QUERY_KEY } from './useUserPreferences';

function registerEntriesKey(owner: OrderSubmissionOwner) {
  return [...registerKey(owner), 'entries'];
}

export function entriesKey(owner: OrderSubmissionOwner, token: string) {
  return [...registerEntriesKey(owner), token];
}

async function readMemberEntries(
  apiClient: AxiosInstance,
  tokens: string[],
  member: string,
  guard: () => void,
  session?: OrderSubmissionSession,
) {
  const classes = await Promise.all(
    tokens.map(async (token) => {
      const rows = await readEveryPage(async (page) => {
        guard();
        const result = await getRegisterEntries(
          apiClient,
          token,
          { member, page },
          { ...session?.requestConfig(), ledovaSubmissionGuard: guard },
        );
        guard();
        return result;
      });
      if (rows.some((row) => !row.changes.some((change) => change.member === member)))
        throw new Error('The register answered with entries for another member.');
      if (rows.some((row) => row.changes.some((change) => !/^-?\d+$/.test(String(change.shares)))))
        throw new Error('The register entries did not give whole share changes.');
      return firstOfEach(rows, ({ uuid }) => uuid).map((entry) => ({ token, entry }));
    }),
  );
  return classes
    .flat()
    .sort(
      (left, right) =>
        right.entry.effectiveOn.localeCompare(left.entry.effectiveOn) ||
        Date.parse(right.entry.recordedAt) - Date.parse(left.entry.recordedAt),
    );
}

export function useShareholder(
  owner: OrderSubmissionOwner,
  guard: () => void,
  company: string,
  member: string,
  session?: OrderSubmissionSession,
  { available = true, accountGuard = guard }: { available?: boolean; accountGuard?: () => void } = {},
) {
  const apiClient = useApiClient();
  const client = useQueryClient();
  const classes = useRegisterClasses(owner, accountGuard, session, available);
  const listed = (classes.data ?? []).filter((item) => item.companyUuid === company);
  const tokens = listed.map(({ uuid }) => uuid);
  const registers = useRegisters(owner, tokens, guard, session, available);
  const particulars = usePeople(owner, tokens[0] ?? '', guard, available && tokens.length > 0, session);
  const entries = useQuery({
    queryKey: [...registerEntriesKey(owner), 'member', member, ...tokens],
    enabled: available && tokens.length > 0,
    queryFn: () => readMemberEntries(apiClient, tokens, member, guard, session),
    ...READ_TIMING,
  });
  const awards = useQuery({
    queryKey: [...registerKey(owner), 'member-awards', company, member],
    enabled: available && tokens.length > 0,
    queryFn: async () => {
      const rows = await readEveryPage(async (page) => {
        guard();
        const response = await getRegisterAwards(
          apiClient,
          { company, member, page },
          { ...session?.requestConfig(), ledovaSubmissionGuard: guard },
        );
        guard();
        return response;
      });
      if (rows.some((row) => row.company !== company || row.member !== member || !hasValidRegisterAwardTotals(row)))
        throw new Error('The awards do not belong to this shareholder or have inconsistent quantities.');
      return rows;
    },
    ...READ_TIMING,
  });
  const named = listed[0];
  const current = registers.data ?? [];
  const holdings = current.flatMap((register) =>
    register.holders.filter((holder) => holder.member === member).map((holder) => ({ register, holder })),
  );
  const preferences = client.getQueryState(USER_PREFERENCES_QUERY_KEY);
  const appointments = useOwnAppointments(owner, accountGuard, { enabled: !!named, session });
  const sourceReady =
    available &&
    preferences?.status === 'success' &&
    preferences.fetchStatus === 'idle' &&
    classes.isSuccess &&
    classes.fetchStatus === 'idle' &&
    registers.isSuccess &&
    registers.fetchStatus === 'idle' &&
    !!named;
  const prepare =
    appointments.isSuccess &&
    !appointments.isFetching &&
    !!appointmentForRegisterStep(appointments.data, company, 'prepare');
  const edit =
    appointments.isSuccess && !appointments.isFetching && !!appointmentForParticularsEdit(appointments.data, company);
  const guardEdit = () => {
    guard();
    for (const key of [
      USER_PREFERENCES_QUERY_KEY,
      registerClassesKey(owner),
      registersKey(owner, tokens),
      ownAppointmentsKey(owner),
    ]) {
      const current = client.getQueryState(key);
      if (current?.status !== 'success' || current.fetchStatus !== 'idle')
        throw new Error('Refresh the register and your current appointment.');
    }
    if (
      !appointmentForParticularsEdit(
        client.getQueryData<OwnCompanyAppointment[]>(ownAppointmentsKey(owner)) ?? [],
        company,
      )
    )
      throw new Error('A current company appointment that can change particulars is required.');
  };
  const authorised =
    appointments.isSuccess &&
    appointments.fetchStatus === 'idle' &&
    hasCurrentRegisterReadAuthority(appointments.data, company);
  const settled = (query: { isSuccess: boolean; fetchStatus: string }) =>
    authorised && query.isSuccess && query.fetchStatus === 'idle';
  const particularsReady = sourceReady && settled(particulars);
  const recorded = particularsReady ? particulars.data?.members.find((row) => row.member === member) : undefined;
  return {
    sourceReady,
    appointments,
    authorised,
    settled,
    recorded,
    canChange: prepare && !!recorded?.particularsRetained,
    canEdit:
      particularsReady && !recorded?.followsProfile && edit && (holdings.length > 0 || recorded?.onRegister === false),
    guardEdit,
    classes,
    company: named ? { uuid: company, name: named.companyName } : undefined,
    tokens,
    registers,
    holdings,
    documentHoldings: holdings.map(({ register: { token } }) => ({
      member,
      token: token.uuid,
      label: `${token.name} · ${token.symbol}`,
    })),
    former: current.flatMap((register) =>
      (register.formerMembers ?? []).filter((row) => row.member === member).map((row) => ({ register, row })),
    ),
    particulars,
    entries,
    awards,
  };
}
