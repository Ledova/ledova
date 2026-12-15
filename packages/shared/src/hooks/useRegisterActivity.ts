import { useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { DESTINATIONS } from '../constants/ui/destinations';
import { READ_TIMING } from '../constants/api';
import { REGISTER_GRANT_COPY } from '../constants/business/register-grants';
import { REGISTER_IMPORT_COPY } from '../constants/business/register-imports';
import { REGISTER_PARTICULARS_COPY } from '../constants/business/register-particulars';
import { getRegisterAllotments } from '../services/register-allotments';
import { getRegisterGrants } from '../services/register-grants';
import { getRegisterImports } from '../services/register-imports';
import { getRegisterParticularsChanges } from '../services/register-particulars';
import { getRegisterTransfers } from '../services/register-transfers';
import type { CompanyShareTokenListItem, OwnCompanyAppointment, PaginatedResponse, RegisterProposal } from '../types';
import { formatShortDate } from '../utils/date';
import { shareCount } from '../utils/formatting';
import { firstOfEach, readEveryPage } from '../utils/pagination';
import { hasCurrentRegisterReadAuthority, registerSteps } from '../utils/register-commands';
import { registerImportTotals } from '../utils/register-imports';
import { particularsChanged } from '../utils/register-particulars';
import { useApiClient } from './useApiClient';
import { registerKey } from './useCompanyOwnership';
import { ownAppointmentsKey, useOwnAppointments } from './useOwnAppointments';
import { particularsKey } from './useParticularsEdit';
import { allotmentsKey } from './useRegisterAllotments';
import { grantsKey } from './useRegisterGrants';
import { importsKey } from './useRegisterImports';
import { transfersKey } from './useRegisterTransfers';
import { USER_PREFERENCES_QUERY_KEY } from './useUserPreferences';
import type { OrderSubmissionOwner, OrderSubmissionSession } from './useSubmissionOwner';

type ActivityClass = Pick<CompanyShareTokenListItem, 'uuid' | 'name' | 'symbol'>;

export interface RegisterActivity {
  record: string;
  taskQuery: QueryKey;
  createdAt: string;
  task: 'issue' | 'transfer' | 'corrections';
  token?: string;
  label: string;
  detail: string;
  figure?: string;
  decision?: 'approve' | 'apply' | 'both';
}

function action(task: RegisterActivity['task'], label: string, context?: string) {
  return { task, label, context, title: context ? DESTINATIONS.companyRegister.tasks[task] : label };
}

const corrections = action('corrections', 'Corrections');
const actions = [action('issue', 'Issue', 'shares'), action('transfer', 'Transfer', 'shares'), corrections];
const historyLinks = [action('issue', 'Issues'), action('transfer', 'Transfers'), corrections];

function activityRow(
  row: RegisterProposal,
  classes: Map<string, ActivityClass>,
  owner: OrderSubmissionOwner,
): RegisterActivity {
  const token = 'token' in row ? row.token : undefined;
  const item = token && classes.get(token);
  const movement = 'companyEventOn' in row;
  const opening = 'members' in row;
  const transfer = 'fromMember' in row;
  const date = movement ? row.companyEventOn : row.asAt;
  const stages = movement
    ? REGISTER_GRANT_COPY.STAGES
    : opening
      ? REGISTER_IMPORT_COPY.STAGES
      : REGISTER_PARTICULARS_COPY.STAGES;
  const label = transfer
    ? `Transfer · ${row.fromName} to ${row.name}`
    : 'agreement' in row
      ? `Investor issue · ${row.name}`
      : 'award' in row
        ? `${row.award ? 'Award issue' : 'Non-paid issue'} · ${row.name}`
        : opening
          ? row.correctionOf
            ? 'Copied opening correction'
            : 'Copied opening'
          : `${particularsChanged(row)} · ${row.name}`;
  let decision: RegisterActivity['decision'];
  if (
    row.status === 'submitted' &&
    row.providedBy === 'company' &&
    date &&
    (row.stage === 'submitted' || row.stage === 'approved')
  ) {
    if (opening || 'award' in row) decision = row.stage === 'approved' ? 'apply' : 'approve';
    else if (movement) decision = 'both';
  }
  return {
    record: row.uuid,
    taskQuery: transfer
      ? transfersKey(owner, row.token)
      : 'agreement' in row
        ? allotmentsKey(owner, row.token)
        : 'award' in row
          ? grantsKey(owner, row.token)
          : opening
            ? importsKey(owner, row.token)
            : particularsKey(owner, row.company),
    createdAt: row.createdAt,
    token,
    task: transfer ? 'transfer' : movement ? 'issue' : 'corrections',
    label,
    detail: [
      item ? item.name : 'Company',
      formatShortDate(date, 'Date not recorded'),
      stages[row.stage] ?? row.stage,
    ].join(' · '),
    figure: movement
      ? shareCount(row.shares)
      : opening
        ? shareCount(registerImportTotals(row.members).total)
        : undefined,
    decision,
  };
}

export function useRegisterActivity(
  owner: OrderSubmissionOwner,
  company: string,
  classes: ActivityClass[],
  guard: () => void,
  available: boolean,
  attention: boolean,
  session?: OrderSubmissionSession,
) {
  const api = useApiClient();
  const client = useQueryClient();
  const appointments = useOwnAppointments(owner, guard, { enabled: available, session });
  const preferences = client.getQueryState(USER_PREFERENCES_QUERY_KEY);
  const settled =
    available &&
    preferences?.status === 'success' &&
    preferences.fetchStatus === 'idle' &&
    appointments.isSuccess &&
    appointments.fetchStatus === 'idle';
  const current = settled ? appointments.data.filter((item) => item.company === company && !item.revokedAt) : [];
  const readable = settled && hasCurrentRegisterReadAuthority(current, company);
  const steps = registerSteps(current, company);
  const canDecide = !!(steps.approve || steps.apply);
  const enabled = readable && (!attention || canDecide);
  const query = useQuery({
    queryKey: [
      ...registerKey(owner),
      'activity',
      session?.getEpoch() ?? 0,
      company,
      attention,
      classes.map(({ uuid }) => uuid),
    ],
    enabled,
    queryFn: async ({ signal }) => {
      const check = () => {
        guard();
        const account = client.getQueryState(USER_PREFERENCES_QUERY_KEY);
        const state = client.getQueryState<OwnCompanyAppointment[]>(ownAppointmentsKey(owner));
        if (
          account?.status !== 'success' ||
          account.fetchStatus !== 'idle' ||
          state?.status !== 'success' ||
          state.fetchStatus !== 'idle' ||
          !hasCurrentRegisterReadAuthority(state.data ?? [], company)
        )
          throw new Error('Your company register access could not be confirmed.');
      };
      const config = { ...session?.requestConfig(), signal, ledovaSubmissionGuard: check };
      const tokens = new Map(classes.map((item) => [item.uuid, item]));
      const params = (page: number) => ({ company, page, status: attention ? ('submitted' as const) : undefined });
      const read = <Row extends RegisterProposal>(
        fetch: (page: number) => Promise<{ data: PaginatedResponse<Row> }>,
        classBound = true,
      ) =>
        readEveryPage(async (page) => {
          check();
          const response = await fetch(page);
          check();
          if (
            response.data.results.some(
              (row) => row.company !== company || (classBound && (!('token' in row) || !tokens.has(row.token))),
            )
          )
            throw new Error('The activity did not identify this company and its share classes.');
          return response;
        });
      const families = await Promise.all([
        read((page) => getRegisterAllotments(api, params(page), config)),
        read((page) => getRegisterGrants(api, params(page), config)),
        read((page) => getRegisterTransfers(api, params(page), config)),
        read((page) => getRegisterImports(api, params(page), config)),
        attention ? [] : read((page) => getRegisterParticularsChanges(api, { company, page }, config), false),
      ]);
      return firstOfEach(families.flat(), (row) => row.uuid)
        .map((row) => activityRow(row, tokens, owner))
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.record.localeCompare(a.record));
    },
    ...READ_TIMING,
    staleTime: 0,
  });
  const ready = enabled && query.isSuccess && query.fetchStatus === 'idle';
  const rows = ready
    ? query.data.filter(
        ({ decision }) =>
          !attention || (decision === 'both' ? steps.approve && steps.apply : decision && steps[decision]),
      )
    : [];
  return {
    rows,
    refreshRecord: (row: RegisterActivity) => {
      if (ready) void client.invalidateQueries({ queryKey: row.taskQuery, exact: true });
    },
    actions: steps.prepare || canDecide ? actions : historyLinks,
    canDecide,
    readable,
    isLoading: !ready && !(readable && attention && !canDecide),
    denied: settled && !readable,
    hasError: appointments.isError || (enabled && query.isError),
    isRefreshing: appointments.isFetching || query.isFetching,
    retry: () => (appointments.isError ? void appointments.refetch() : void query.refetch()),
  };
}
