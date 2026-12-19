import {
  CACHE_TIMING,
  COMPANY_TOKEN_ENDPOINTS,
  DESTINATIONS,
  PAGE_SIZE,
  REGISTER_IMPORT_COPY,
  AUTH_QUERY_KEY,
  USER_PREFERENCES_ENDPOINTS,
  USER_PREFERENCES_QUERY_KEY,
  ownershipSummary,
  type CompanyOwnershipSummary,
  type TokenHoldersResponse,
  REGISTER_QUERY_KEY,
  registerKey,
  registerHoldersKey,
} from '@ledova/shared';
import { QueryClient } from '@tanstack/react-query';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import CompanyDashboardPage from '.';
import { CompanyContextProvider } from '@components/CompanyContextProvider';
import { LedgerNavigationProvider } from '@components/LedgerNavigationProvider';
import { MemberRecordsProvider } from '@components/member-records/MemberRecordsProvider';
import {
  ALLOTMENT_REQUEST,
  allotmentFrom,
  companyPreferences,
  companyRecord,
  prepareCompanyClient,
  renderCompanyPage,
} from '../../testSupport/company';

const APPOINTMENTS = '/api/v1/company-authority/appointments/';
const readerAppointment = {
  uuid: 'appointment-one',
  company: 'company-one',
  companyName: 'Example Company',
  capabilities: ['read_register'],
  status: 'active',
  isEffective: true,
  revokedAt: null,
  expiresAt: null,
};
const api = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@services/apiClient', () => ({ default: api }));

function register(uuid: string, shares: string): TokenHoldersResponse {
  return {
    token: { uuid, name: `${uuid} shares`, symbol: uuid.toUpperCase() },
    initialized: true,
    issuedSupply: shares,
    totalHolders: 1,
    holders: [
      {
        member: 'same-member',
        name: 'Example Shareholder',
        balance: shares,
        percentage: 100,
        holderType: 'member',
        enteredOn: '2026-10-11',
        identitySource: 'particulars',
        shareClass: uuid,
        source: 'register',
      },
    ],
    formerMembers: [],
    formerMembersAsAt: null,
  };
}

function overview(registers: TokenHoldersResponse[], sequences: Record<string, number> = {}): CompanyOwnershipSummary {
  const summary = ownershipSummary(registers);
  return {
    company: 'company-one',
    companyName: 'Example Company',
    asAt: '2026-10-26T00:00:00Z',
    complete: summary.issued !== null,
    issuedSupply: summary.issued,
    totalHolders: summary.shareholders,
    classes: registers.map((row) => ({
      uuid: row.token.uuid,
      name: row.token.name,
      symbol: row.token.symbol,
      tokenType: 'ordinary',
      initialized: row.initialized,
      issuedSupply: row.issuedSupply,
      totalHolders: row.initialized ? row.totalHolders : null,
      sequence: row.initialized ? (sequences[row.token.uuid] ?? 1) : null,
      recordedAt: row.initialized ? '2026-10-26T00:00:00Z' : null,
    })),
  };
}

function holderPage(row: TokenHoldersResponse, params: { page?: number; page_size?: number }, sequence = 1) {
  const page = params.page ?? 1;
  const size = params.page_size ?? PAGE_SIZE;
  const results = row.holders
    .slice((page - 1) * size, page * size)
    .map((holder) => ({ member: holder.member, name: holder.name, balance: holder.balance, percentage: '0.00' }));
  return {
    data: {
      count: row.holders.length,
      next: page * size < row.holders.length ? '?page=2' : null,
      previous: page > 1 ? '?page=1' : null,
      token: row.token.uuid,
      sequence,
      issuedSupply: row.issuedSupply,
      asAt: '2026-10-26T00:00:00Z',
      results,
    },
  };
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it('explores exact bounded company ownership and withholds incomplete, failed and old-account replies', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  const ordinary = register('ordinary', '9007199254740993');
  ordinary.holders = Array.from({ length: 28 }, (_, index) => ({
    ...ordinary.holders[0],
    member: index === 0 ? 'same-member' : `small-${index}`,
    name: index === 0 ? 'Example Shareholder' : `Small holder ${index}`,
    balance: index === 0 ? '9007199254740966' : '1',
    percentage: 0,
  }));
  ordinary.totalHolders = 28;
  const preference = register('preference', '7');
  const allottedPreference = {
    ...preference,
    issuedSupply: '1007',
    totalHolders: 2,
    holders: [
      ...preference.holders,
      { ...preference.holders[0], member: 'new-investor', name: 'New investor', balance: '1000' },
    ],
  };
  const empty = { ...ordinary, issuedSupply: '0', holders: [], totalHolders: 0 };
  const unopened = {
    ...preference,
    initialized: false,
    issuedSupply: null,
    holders: [],
    totalHolders: 0,
  };
  const split = {
    ...ordinary,
    issuedSupply: '100',
    totalHolders: 2,
    holders: [
      { ...ordinary.holders[0], member: 'split-a', name: 'Split holder A', balance: '65', percentage: 65 },
      { ...ordinary.holders[0], member: 'split-b', name: 'Split holder B', balance: '35', percentage: 35 },
    ],
  };
  expect(ownershipSummary([ordinary, preference])).toEqual({
    issued: '9007199254741000',
    shareholders: 28,
    classes: 2,
    unopened: 0,
  });
  expect(() => ownershipSummary([ordinary, { ...preference, issuedSupply: '8' }])).toThrow(/do not agree/);
  expect(() => ownershipSummary([ordinary, ordinary])).toThrow(/more than once/);
  const paged = (results: unknown[]) => ({ data: { count: results.length, results, next: null, previous: null } });
  let mode = 'complete';
  let finishHolders!: (response: ReturnType<typeof holderPage>) => void;
  const pendingHolders = new Promise<ReturnType<typeof holderPage>>((resolve) => {
    finishHolders = resolve;
  });
  let finishOverview!: (response: { data: CompanyOwnershipSummary }) => void;
  const pendingOverview = new Promise<{ data: CompanyOwnershipSummary }>((resolve) => {
    finishOverview = resolve;
  });
  const additional = Array.from({ length: 26 }, (_, index) => register(`class-${String(index).padStart(2, '0')}`, '1'));
  const inventory = () => {
    if (mode === 'draft-empty') return [];
    if (mode === 'draft-single') return [unopened];
    if (mode === 'draft-many') return [unopened, { ...unopened, token: ordinary.token }];
    return mode === 'many' ? [ordinary, preference, ...additional] : [ordinary, preference];
  };
  api.get.mockImplementation(async (url: string, config?: { params?: { page?: number } }) => {
    if (url === USER_PREFERENCES_ENDPOINTS.BASE)
      return { data: companyPreferences(mode === 'readable-investor' ? 'investor' : 'company') };
    if (url === '/api/v1/companies/')
      return paged([companyRecord({ name: 'Example Company', status: 'active', statusDisplay: 'Active' })]);
    if (url === APPOINTMENTS) return paged([readerAppointment]);
    if (url === COMPANY_TOKEN_ENDPOINTS.REGISTER)
      return paged(
        inventory().map(({ token }) => ({
          uuid: token.uuid,
          companyUuid: 'company-one',
          companyName: 'Example Company',
        })),
      );
    if (url === COMPANY_TOKEN_ENDPOINTS.OWNERSHIP) {
      if (mode === 'failed') throw new Error('Ownership read failed');
      if (mode === 'pending-overview') return pendingOverview;
      const data = overview(
        mode === 'many' || mode.startsWith('draft-')
          ? inventory()
          : [
              mode.startsWith('split-') ? split : mode === 'zero' ? empty : ordinary,
              mode === 'unopened' ? unopened : mode === 'issued' ? allottedPreference : preference,
            ],
        mode === 'issued' ? { preference: 2 } : {},
      );
      return { data: mode === 'inconsistent' ? { ...data, issuedSupply: '5' } : data };
    }
    if (url === COMPANY_TOKEN_ENDPOINTS.OWNERSHIP_HOLDERS('ordinary')) {
      if (mode === 'denied') throw { response: { status: 404 } };
      if (mode === 'pending-holders') return pendingHolders;
      if (mode.startsWith('split-')) {
        const page = holderPage(split, config?.params ?? {});
        const results =
          mode === 'split-empty'
            ? []
            : mode === 'split-single'
              ? page.data.results.slice(0, 1)
              : mode === 'split-short'
                ? page.data.results.map((holder, index) => (index === 1 ? { ...holder, balance: '15' } : holder))
                : page.data.results;
        return { data: { ...page.data, results } };
      }
      return holderPage(mode === 'zero' ? empty : ordinary, config?.params ?? {});
    }
    if (url === COMPANY_TOKEN_ENDPOINTS.OWNERSHIP_HOLDERS('preference'))
      return holderPage(
        mode === 'issued' ? allottedPreference : preference,
        config?.params ?? {},
        mode === 'issued' ? 2 : 1,
      );
    const extra = additional.find((row) => url === COMPANY_TOKEN_ENDPOINTS.OWNERSHIP_HOLDERS(row.token.uuid));
    if (extra) return holderPage(extra, config?.params ?? {});
    return paged([]);
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  prepareCompanyClient(client);
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  const wrapped = (
    <LedgerNavigationProvider>
      <CompanyContextProvider>
        <CompanyDashboardPage />
      </CompanyContextProvider>
    </LedgerNavigationProvider>
  );
  const view = renderCompanyPage(client, <MemberRecordsProvider>{wrapped}</MemberRecordsProvider>, 'Dashboard', {
    entry: '/home',
    path: '/home',
  });
  const refresh = async () => {
    await act(async () => {
      await Promise.all([
        client.refetchQueries({ queryKey: USER_PREFERENCES_QUERY_KEY }),
        client.refetchQueries({ queryKey: REGISTER_QUERY_KEY }),
      ]);
    });
  };
  const summary = await screen.findByRole('region', { name: 'Company ownership summary' });
  expect(within(summary).getByText('9,007,199,254,741,000')).toBeTruthy();
  expect(within(summary).getByText('Current shareholders').parentElement!.textContent).toBe('Current shareholders28');
  expect(api.get.mock.calls.some(([url]) => String(url).endsWith('/ownership-holders/'))).toBe(false);
  expect(api.get.mock.calls.map(([url]) => url)).not.toContain(COMPANY_TOKEN_ENDPOINTS.HOLDERS('ordinary'));
  expect(screen.getByRole('button', { name: 'Explore ordinary shares (ORDINARY)' })).toBeTruthy();
  await waitFor(() => expect(client.isFetching()).toBe(0));
  const idleReads = api.get.mock.calls.length;
  await act(async () => vi.advanceTimersByTimeAsync(120_000));
  expect(api.get.mock.calls).toHaveLength(idleReads);
  expect(screen.getByRole('region', { name: 'Company ownership summary' })).toBe(summary);
  vi.useRealTimers();
  mode = 'pending-overview';
  let refreshingOverview!: Promise<void>;
  await act(async () => {
    refreshingOverview = client.refetchQueries({
      queryKey: [...registerHoldersKey({ userUuid: 'profile-one', ownerAccountUuid: 'account-one' }), 'ownership'],
      type: 'active',
    });
  });
  expect(await screen.findByText('Loading the register…')).toBeTruthy();
  expect(screen.queryByRole('region', { name: 'Company ownership summary' })).toBeNull();
  expect(screen.queryByRole('list', { name: 'Share classes' })).toBeNull();
  expect(screen.queryByText('9,007,199,254,741,000')).toBeNull();
  mode = 'complete';
  await act(async () => {
    finishOverview({ data: overview([ordinary, preference]) });
    await refreshingOverview;
  });
  expect(await screen.findByRole('region', { name: 'Company ownership summary' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Explore ordinary shares (ORDINARY)' }));
  const holders = await screen.findByRole('list', { name: 'ordinary shares shareholders' });
  expect(within(holders).getByText('9,007,199,254,740,966')).toBeTruthy();
  mode = 'pending-holders';
  let refreshing!: Promise<void>;
  await act(async () => {
    refreshing = client.refetchQueries({
      queryKey: [
        ...registerHoldersKey({ userUuid: 'profile-one', ownerAccountUuid: 'account-one' }),
        'ownership-holders',
      ],
      type: 'active',
    });
  });
  expect(await screen.findByText('Loading shareholders…')).toBeTruthy();
  expect(screen.queryByRole('list', { name: 'ordinary shares shareholders' })).toBeNull();
  expect(screen.queryByText('Example Shareholder')).toBeNull();
  expect(screen.queryByText('9,007,199,254,740,966')).toBeNull();
  mode = 'complete';
  await act(async () => {
    finishHolders(holderPage(ordinary, {}));
    await refreshing;
  });
  expect(await screen.findByRole('list', { name: 'ordinary shares shareholders' })).toBeTruthy();
  const holderReads = api.get.mock.calls.filter(
    ([url]) => url === COMPANY_TOKEN_ENDPOINTS.OWNERSHIP_HOLDERS('ordinary'),
  ).length;
  const issuedAt = Date.now();
  mode = 'issued';
  await act(async () => {
    await client.invalidateQueries({
      queryKey: registerHoldersKey({ userUuid: 'profile-one', ownerAccountUuid: 'account-one' }),
    });
  });
  const issuedSummary = await screen.findByRole('region', { name: 'Company ownership summary' });
  expect(await within(issuedSummary).findByText('9,007,199,254,742,000')).toBeTruthy();
  expect(within(issuedSummary).getByText('Current shareholders').parentElement!.textContent).toBe(
    'Current shareholders29',
  );
  await waitFor(() => {
    expect(
      api.get.mock.calls.filter(([url]) => url === COMPANY_TOKEN_ENDPOINTS.OWNERSHIP_HOLDERS('ordinary')).length,
    ).toBeGreaterThan(holderReads);
  });
  expect(Date.now() - issuedAt).toBeLessThan(CACHE_TIMING.SHORT_STALE_TIME);
  mode = 'complete';
  await act(async () => {
    await client.invalidateQueries({
      queryKey: registerHoldersKey({ userUuid: 'profile-one', ownerAccountUuid: 'account-one' }),
    });
  });
  expect(await screen.findByRole('list', { name: 'ordinary shares shareholders' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /Next/ }));
  expect(await screen.findByText('11–20 of 28 shareholders')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /Next/ }));
  expect(await screen.findByText('21–28 of 28 shareholders')).toBeTruthy();
  expect(
    within(screen.getByRole('heading', { name: 'ordinary shares' }).closest('section')!).queryByRole('button', {
      name: 'Filters',
    }),
  ).toBeNull();
  expect(screen.queryByText('Example Shareholder')).toBeNull();
  const smallHolding = screen.getByRole('button', { name: 'Highlight Small holder 27’s holding' });
  expect(within(smallHolding).getByText('<0.01%')).toBeTruthy();
  const smallBar = smallHolding.querySelector<HTMLElement>('[aria-hidden="true"] > span');
  expect(Number.parseFloat(smallBar!.style.width)).toBeGreaterThan(0);
  expect(Number.parseFloat(smallBar!.style.width)).toBeLessThan(0.01);
  mode = 'denied';
  await act(async () => {
    await client.refetchQueries({
      queryKey: [
        ...registerHoldersKey({ userUuid: 'profile-one', ownerAccountUuid: 'account-one' }),
        'ownership-holders',
      ],
      type: 'active',
    });
  });
  expect(await screen.findByText('Your ownership records could not be loaded.')).toBeTruthy();
  await waitFor(() => expect(client.isFetching()).toBe(0));
  expect(screen.queryByRole('region', { name: 'Company ownership summary' })).toBeNull();
  expect(screen.queryByText('Small holder 27')).toBeNull();
  mode = 'complete';
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByRole('region', { name: 'Company ownership summary' })).toBeTruthy();
  expect(await screen.findByText('Example Shareholder')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Back to overview' }));
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Explore ordinary shares (ORDINARY)' }));

  mode = 'many';
  await refresh();
  await screen.findByRole('searchbox', { name: 'Search share classes' });
  const classPager = screen.getByRole('navigation', { name: 'Share classes' });
  fireEvent.click(within(classPager).getByRole('button', { name: /Next/ }));
  fireEvent.click(within(classPager).getByRole('button', { name: /Next/ }));
  expect(await screen.findByText('21–28 of 28 share classes')).toBeTruthy();
  const lastClass = await screen.findByRole('button', { name: 'Explore class-25 shares (CLASS-25)' });
  expect(api.get.mock.calls.some(([url]) => url === COMPANY_TOKEN_ENDPOINTS.OWNERSHIP_HOLDERS('class-25'))).toBe(false);
  fireEvent.click(lastClass);
  expect(await screen.findByRole('list', { name: 'class-25 shares shareholders' })).toBeTruthy();
  const lastRead = api.get.mock.calls.find(([url]) => url === COMPANY_TOKEN_ENDPOINTS.OWNERSHIP_HOLDERS('class-25'));
  expect(lastRead?.[1].params).toMatchObject({ page: 1 });
  expect(lastRead?.[1].params).not.toHaveProperty('search');
  fireEvent.click(screen.getByRole('button', { name: 'Back to overview' }));
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Explore class-25 shares (CLASS-25)' }));
  expect(screen.getByText('21–28 of 28 share classes')).toBeTruthy();
  fireEvent.change(screen.getByRole('searchbox', { name: 'Search share classes' }), { target: { value: 'class-25' } });
  expect(await screen.findByText('1 share class matches your search.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Explore ordinary shares (ORDINARY)' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Explore class-25 shares (CLASS-25)' }));
  expect(await screen.findByRole('list', { name: 'class-25 shares shareholders' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Back to overview' }));
  expect((screen.getByRole('searchbox', { name: 'Search share classes' }) as HTMLInputElement).value).toBe('');
  mode = 'zero';
  await refresh();
  fireEvent.click(await screen.findByRole('button', { name: 'Explore ordinary shares (ORDINARY)' }));
  expect(await screen.findByText('No current shareholders yet.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Back to overview' }));
  for (const incomplete of ['split-empty', 'split-single', 'split-short']) {
    mode = incomplete;
    await refresh();
    fireEvent.click(await screen.findByRole('button', { name: 'Explore ordinary shares (ORDINARY)' }));
    expect(await screen.findByText('The class’s shareholders could not be confirmed.')).toBeTruthy();
    expect(screen.queryByText('Split holder A')).toBeNull();
    expect(screen.queryByText('Split holder B')).toBeNull();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Back to overview' }));
  }
  mode = 'split-valid';
  await refresh();
  fireEvent.click(await screen.findByRole('button', { name: 'Explore ordinary shares (ORDINARY)' }));
  expect(await screen.findByText('Split holder A')).toBeTruthy();
  expect(screen.getByText('Split holder B')).toBeTruthy();
  expect(screen.queryByText('The class’s shareholders could not be confirmed.')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Back to overview' }));
  mode = 'unopened';
  await refresh();
  expect(await screen.findByText(/Company totals are not complete/)).toBeTruthy();
  expect(screen.getAllByText('Not complete')).toHaveLength(2);
  expect(screen.queryByText('9,007,199,254,741,000')).toBeNull();
  expect(screen.queryByText('0 issued shares')).toBeNull();
  expect(screen.queryByRole('heading', { name: 'Getting started' })).toBeNull();
  mode = 'draft-empty';
  await refresh();
  expect(await screen.findByText(REGISTER_IMPORT_COPY.SETUP_NOTE)).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Set up your ledger' }).getAttribute('href')).toBe(
    `${DESTINATIONS.companyRegister.path}?company=company-one`,
  );
  expect(screen.queryByRole('heading', { name: 'Ownership overview' })).toBeNull();
  expect(screen.queryByText('Not complete')).toBeNull();
  mode = 'draft-single';
  await refresh();
  await waitFor(() =>
    expect(screen.getByRole('link', { name: 'Continue setup' }).getAttribute('href')).toBe(
      `${DESTINATIONS.companyRegister.path}?company=company-one`,
    ),
  );
  mode = 'draft-many';
  await refresh();
  await waitFor(() =>
    expect(screen.getByRole('link', { name: 'Continue setup' }).getAttribute('href')).toBe(
      `${DESTINATIONS.companyRegister.path}?company=company-one`,
    ),
  );
  for (const failed of ['failed', 'inconsistent']) {
    mode = failed;
    await refresh();
    expect(await screen.findByText('Your ownership records could not be loaded.')).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Company ownership summary' })).toBeNull();
    expect(screen.queryByText('Example Shareholder')).toBeNull();
  }
  mode = 'readable-investor';
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByRole('button', { name: 'Explore ordinary shares (ORDINARY)' })).toBeTruthy();
  expect(screen.queryByRole('combobox', { name: 'Company' })).toBeNull();
  expect(api.get.mock.calls.map(([url]) => url)).toContain('/api/v1/companies/');
  view.unmount();
  client.clear();

  const previousRead = api.get.getMockImplementation()!;
  let accountUnavailable = true;
  api.get.mockImplementation((url, config) => {
    if (url === USER_PREFERENCES_ENDPOINTS.BASE && accountUnavailable) throw new Error('Account unavailable');
    if (url === APPOINTMENTS) return paged([{ ...readerAppointment, capabilities: ['approve', 'apply'] }]);
    if (url === COMPANY_TOKEN_ENDPOINTS.REGISTER_ALLOTMENTS)
      return paged([{ ...allotmentFrom(ALLOTMENT_REQUEST), company: readerAppointment.company }]);
    return previousRead(url, config);
  });
  const coldClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  coldClient.setQueryData(AUTH_QUERY_KEY, { data: { valid: true } });
  const coldView = renderCompanyPage(
    coldClient,
    <LedgerNavigationProvider>
      <CompanyContextProvider>
        <CompanyDashboardPage />
      </CompanyContextProvider>
    </LedgerNavigationProvider>,
    'Dashboard',
  );
  expect(await screen.findByText('Your account could not be loaded.')).toBeTruthy();
  expect(screen.queryByText('Loading your account…')).toBeNull();
  accountUnavailable = false;
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByRole('region', { name: 'Company ownership summary' })).toBeTruthy();
  const attention = await screen.findByRole('link', { name: '1 decision to review' });
  expect(attention.getAttribute('href')).toBe(
    `${DESTINATIONS.companyRegister.path}?company=company-one&attention=mine#activity`,
  );
  expect(
    screen.getAllByRole('heading', { name: /^(Needs attention|Ownership overview)$/ }).map((node) => node.textContent),
  ).toEqual(['Needs attention', 'Ownership overview']);
  coldView.unmount();
  coldClient.clear();
  api.get.mockImplementation(previousRead);

  for (const delayed of ['classes', 'overview', 'holders'] as const) {
    const oldRegister = register('old-class', '11');
    oldRegister.holders[0].name = 'Old account shareholder';
    const currentRegister = register('current-class', '13');
    currentRegister.holders[0].name = 'Current account shareholder';
    const currentPreferences = {
      ...companyPreferences(),
      userProfile: 'profile-two',
      userAccount: { ...companyPreferences().userAccount!, uuid: 'account-two' },
    };
    const classesFor = (row: TokenHoldersResponse) =>
      paged([{ uuid: row.token.uuid, companyUuid: 'company-one', companyName: 'Example Company' }]);
    let finish!: (response: { data: unknown }) => void;
    const pending = new Promise<{ data: unknown }>((resolve) => {
      finish = resolve;
    });
    let changed = false;
    let requested = false;
    let oldGuard: (() => void) | undefined;
    let currentGuard: (() => void) | undefined;
    api.get.mockImplementation(
      async (url: string, config?: { ledovaSubmissionGuard?: () => void; params?: { page?: number } }) => {
        if (url === USER_PREFERENCES_ENDPOINTS.BASE)
          return { data: changed ? currentPreferences : companyPreferences() };
        const delayedUrl =
          delayed === 'classes'
            ? COMPANY_TOKEN_ENDPOINTS.REGISTER
            : delayed === 'overview'
              ? COMPANY_TOKEN_ENDPOINTS.OWNERSHIP
              : COMPANY_TOKEN_ENDPOINTS.OWNERSHIP_HOLDERS('old-class');
        if (!requested && !changed && url === delayedUrl) {
          requested = true;
          oldGuard = config?.ledovaSubmissionGuard;
          return pending;
        }
        const row = changed ? currentRegister : oldRegister;
        if (url === '/api/v1/companies/')
          return paged([companyRecord({ name: 'Example Company', status: 'active', statusDisplay: 'Active' })]);
        if (url === APPOINTMENTS) return paged([readerAppointment]);
        if (url === COMPANY_TOKEN_ENDPOINTS.REGISTER) return classesFor(row);
        if (url === COMPANY_TOKEN_ENDPOINTS.OWNERSHIP) {
          if (changed) currentGuard = config?.ledovaSubmissionGuard;
          return { data: overview([row]) };
        }
        if (url === COMPANY_TOKEN_ENDPOINTS.OWNERSHIP_HOLDERS(row.token.uuid))
          return holderPage(row, config?.params ?? {});
        return paged([]);
      },
    );
    const sessionClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    prepareCompanyClient(sessionClient);
    const sessionView = renderCompanyPage(
      sessionClient,
      <LedgerNavigationProvider>
        <CompanyContextProvider>
          <CompanyDashboardPage />
        </CompanyContextProvider>
      </LedgerNavigationProvider>,
      'Dashboard',
    );
    if (delayed === 'holders')
      fireEvent.click(await screen.findByRole('button', { name: 'Explore old-class shares (OLD-CLASS)' }));
    await waitFor(() => expect(requested).toBe(true));
    expect(oldGuard).toBeTypeOf('function');
    expect(() => oldGuard!()).not.toThrow();
    const oldRoot = registerKey({ userUuid: 'profile-one', ownerAccountUuid: 'account-one' });
    const oldQuery = sessionClient
      .getQueryCache()
      .findAll({ queryKey: oldRoot })
      .find((query) => query.state.fetchStatus === 'fetching');
    expect(oldQuery).toBeTruthy();
    await act(async () => {
      changed = true;
      sessionClient.setQueryData(USER_PREFERENCES_QUERY_KEY, { data: currentPreferences });
    });
    const choice = await screen.findByRole('button', { name: 'Explore current-class shares (CURRENT-CLASS)' });
    fireEvent.click(choice);
    expect(await screen.findByText('Current account shareholder')).toBeTruthy();
    expect(() => oldGuard!()).toThrow(/Your signed-in account changed/);
    await act(async () =>
      finish(
        delayed === 'classes'
          ? classesFor(oldRegister)
          : delayed === 'overview'
            ? { data: overview([oldRegister]) }
            : holderPage(oldRegister, {}),
      ),
    );
    await waitFor(() => expect(oldQuery!.state.fetchStatus).toBe('idle'));
    expect(oldQuery!.state.status).toBe('error');
    expect(oldQuery!.state.data).toBeUndefined();
    expect(screen.queryByText('Old account shareholder')).toBeNull();
    const boundGuard = currentGuard!;
    expect(() => boundGuard()).not.toThrow();
    await act(async () => {
      sessionClient.setQueryData(AUTH_QUERY_KEY, { data: { valid: false } });
      sessionClient.setQueryData(AUTH_QUERY_KEY, { data: { valid: true } });
    });
    expect(() => boundGuard()).toThrow(/Your signed-in account changed/);
    sessionView.unmount();
    sessionClient.clear();
  }
});
