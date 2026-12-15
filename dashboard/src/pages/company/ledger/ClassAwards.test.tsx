// @vitest-environment jsdom

import {
  allotmentsKey,
  COMPANY_TOKEN_ENDPOINTS as URLS,
  DESTINATIONS,
  REGISTER_AWARD_COPY as COPY,
  REGISTER_GRANT_COPY as GRANT,
  ApiClientProvider,
  USER_PREFERENCES_QUERY_KEY,
  formatDate,
  registerKey,
  ownAppointmentsKey,
  registerClassesKey,
  registerHoldersKey,
  awardsKey,
  grantsKey,
} from '@ledova/shared';
import type {
  OwnCompanyAppointment,
  RegisterAward,
  RegisterAwardVesting,
  RegisterAwardEnd,
  RegisterAwardVestingReversal,
  RegisterGrant,
} from '@ledova/shared';
import { focusManager, onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  APPOINTMENT,
  AWARD_REQUEST,
  REGISTER,
  awardFrom,
  vestingFrom,
  endFrom,
  vestingReversalFrom,
} from '../../../testSupport/company';
import { ClassAwards } from './ClassAwards';
import { GrantForm } from './GrantForm';
import CompanyRegisterAwardPage from './award';
import { LedgerNavigation, type LedgerNavigationState } from '@components/LedgerNavigation';

import apiClient from '@services/apiClient';
import CompanyRegisterPage from '.';
import { companyPreferences, prepareCompanyClient } from '../../../testSupport/company';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), save: vi.fn() }));
vi.mock('@services/apiClient', () => ({ default: api }));
vi.mock('@utils/saveFile', async (original) => ({
  ...(await original<object>()),
  saveFile: api.save,
  BROWSER_FILES: { save: api.save },
}));
const OWNER = { userUuid: 'profile-one', ownerAccountUuid: 'account-one' };
const guard = () => {};
const FILE = new File(['%PDF synthetic'], 'synthetic.pdf', { type: 'application/pdf' });
let client: QueryClient;
let appointments: OwnCompanyAppointment[];
let awards: RegisterAward[];
let events: RegisterAwardVesting[];
let ends: RegisterAwardEnd[];
let reversals: RegisterAwardVestingReversal[];
let mismatchedEndReceipt: boolean;
let failedRead: 'award' | 'vesting' | 'change' | null;
let ledgerStates: (LedgerNavigationState | null)[];
const AWARD_ROW = new RegExp(`^${AWARD_REQUEST.name}`);
const ledgerNavigation = {
  state: null,
  setState: (value: unknown) => {
    ledgerStates.push(typeof value === 'function' ? null : (value as LedgerNavigationState | null));
  },
};
const submissions = (url: string) =>
  api.post.mock.calls.filter(([endpoint]) => endpoint === url).map(([, body]) => body);

function awardView(onHeldChange?: (token: string, held: boolean) => void, active = true, sourceReady = true) {
  return (
    <QueryClientProvider client={client}>
      <ApiClientProvider client={apiClient}>
        <LedgerNavigation.Provider value={ledgerNavigation}>
          <MemoryRouter initialEntries={['/company/ledger#awards']}>
            <Routes>
              <Route
                path={DESTINATIONS.companyRegister.path}
                element={
                  <ClassAwards
                    owner={OWNER}
                    company={APPOINTMENT.company}
                    registers={[REGISTER]}
                    guard={guard}
                    onHeldChange={onHeldChange}
                    active={active}
                    sourceReady={sourceReady}
                  />
                }
              />
              <Route path={DESTINATIONS.companyRegisterAward.path} element={<CompanyRegisterAwardPage />} />
            </Routes>
          </MemoryRouter>
        </LedgerNavigation.Provider>
      </ApiClientProvider>
    </QueryClientProvider>
  );
}

async function openAward() {
  fireEvent.click(await screen.findByRole('link', { name: AWARD_ROW }));
  await screen.findByRole('heading', { level: 1, name: AWARD_REQUEST.name! });
}

const awardHeld = () => ledgerStates.filter(Boolean).at(-1)?.held;

function show(onHeldChange?: (token: string, held: boolean) => void) {
  return render(awardView(onHeldChange));
}

beforeEach(() => {
  window.history.replaceState({}, '', '/company/ledger#awards');
  client = new QueryClient({
    defaultOptions: {
      queries: { retry: false, refetchOnWindowFocus: false, refetchOnReconnect: false, refetchInterval: false },
      mutations: { retry: false },
    },
  });
  appointments = [APPOINTMENT];
  awards = [];
  events = [];
  ends = [];
  reversals = [];
  mismatchedEndReceipt = false;
  failedRead = null;
  ledgerStates = [];
  prepareCompanyClient(client);
  api.save.mockReset();
  api.get.mockReset().mockImplementation(async (url) => {
    if (url === '/api/v1/company-authority/appointments/') return { data: { results: appointments, next: null } };
    if (url === '/api/user-preferences/') return { data: companyPreferences() };
    if (url === '/api/auth/verify/') return { data: { valid: true } };
    if (url === URLS.REGISTER)
      return {
        data: {
          results: [
            { uuid: REGISTER.token.uuid, companyUuid: APPOINTMENT.company, companyName: APPOINTMENT.companyName },
          ],
          next: null,
        },
      };
    if (url === URLS.HOLDERS(REGISTER.token.uuid)) return { data: REGISTER };
    if (awards.some((award) => url === URLS.REGISTER_AWARD(award.uuid))) {
      if (failedRead === 'award') throw new Error('The recorded award could not be refreshed');
      return { data: awards.find((award) => url === URLS.REGISTER_AWARD(award.uuid)) };
    }
    if (url === URLS.REGISTER_AWARDS) {
      if (failedRead === 'award') throw new Error('Recorded awards could not be refreshed');
      return { data: { results: awards, next: null } };
    }
    if (url === URLS.REGISTER_GRANTS) return { data: { results: [], next: null } };
    if (url === URLS.REGISTER_AWARD_VESTINGS) {
      if (failedRead === 'vesting') throw new Error('Recorded vesting could not be refreshed');
      return { data: { results: events, next: null } };
    }
    if (url === URLS.REGISTER_AWARD_ENDS || url === URLS.REGISTER_AWARD_VESTING_REVERSALS) {
      if (failedRead === 'change') throw new Error('Award changes could not be refreshed');
      return { data: { results: url === URLS.REGISTER_AWARD_ENDS ? ends : reversals, next: null } };
    }
    if (ends.some((event) => url === URLS.REGISTER_AWARD_END(event.uuid)))
      return {
        data: {
          ...ends.find((event) => url === URLS.REGISTER_AWARD_END(event.uuid))!,
          ...(mismatchedEndReceipt ? { evidenceFingerprint: 'b'.repeat(64) } : {}),
        },
      };
    if (reversals.some((event) => url === URLS.REGISTER_AWARD_VESTING_REVERSAL(event.uuid)))
      return { data: reversals.find((event) => url === URLS.REGISTER_AWARD_VESTING_REVERSAL(event.uuid)) };
    if (events.some((event) => url === URLS.REGISTER_AWARD_VESTING(event.uuid)))
      return { data: events.find((event) => url === URLS.REGISTER_AWARD_VESTING(event.uuid)) };
    if (url === URLS.REGISTER_MEMBERS(REGISTER.token.uuid))
      return {
        data: {
          members: awards.map((award) => ({
            member: award.member,
            name: award.recipientName,
            residentialAddress: award.recipientResidentialAddress,
            currentShares: '0',
            enteredOn: null,
            lastCeasedOn: null,
            particularsRetained: true,
            onRegister: false,
          })),
          awardRecipients: [],
        },
      };
    throw new Error(`Unexpected request: ${url}`);
  });
  api.post.mockReset().mockImplementation(async (url, body) => {
    if (url === URLS.REGISTER_EVIDENCE) {
      const form = body as FormData;
      const file = form.get('file') as File;
      return {
        data: {
          uuid: `evidence-${form.get('idempotency_key')}`,
          company: form.get('company_id'),
          appointment: form.get('appointment'),
          kind: form.get('kind'),
          idempotencyKey: form.get('idempotency_key'),
          originalFilename: file.name,
          fileSize: file.size,
          mimeType: file.type,
          sha256: 'a'.repeat(64),
          providedBy: 'company',
          createdAt: '2026-10-07T00:00:00Z',
        },
      };
    }
    if (url === URLS.REGISTER_AWARDS) {
      const award = awardFrom(body);
      awards = [award];
      failedRead = 'award';
      return { data: award };
    }
    if (url === URLS.REGISTER_AWARD_VESTINGS) {
      const event = vestingFrom(body);
      events = [event];
      awards = [
        {
          ...awards[0],
          vestedShares: event.shares,
          availableShares: event.shares,
          unvestedRemainingShares: (BigInt(awards[0].shares) - BigInt(event.shares)).toString(),
        },
      ];
      failedRead = 'vesting';
      return { data: event };
    }
    throw new Error(`Unexpected request: ${url}`);
  });
});

afterEach(() => {
  cleanup();
  focusManager.setFocused(undefined);
  onlineManager.setOnline(true);
  window.history.replaceState({}, '', '/');
  client.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it('retains original award, vesting and linked issue preparations through interrupted responses without duplicating their effects', async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  const view = show();
  for (const kind of ['award', 'vesting'] as const) {
    if (kind === 'vesting') await openAward();
    const open = await screen.findByRole('button', { name: kind === 'award' ? COPY.SUBMIT : 'Record vesting' });
    await waitFor(() => expect((open as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(open);
    if (kind === 'award') {
      for (const [label, value] of [
        ['Name', AWARD_REQUEST.name!],
        ['Residential address', AWARD_REQUEST.residentialAddress!],
        [COPY.SHARES, AWARD_REQUEST.shares],
        ['Date', AWARD_REQUEST.termsOn],
        ['Terms', AWARD_REQUEST.terms],
        ['Schedule', AWARD_REQUEST.schedule],
      ])
        fireEvent.change(await screen.findByLabelText(label), { target: { value } });
    } else fireEvent.change(await screen.findByLabelText('Shares in this event'), { target: { value: '100' } });
    fireEvent.change(screen.getByLabelText('Document'), {
      target: { files: [FILE] },
    });
    const fileLabel = 'Document';
    const fileInput = screen.getByLabelText(fileLabel) as HTMLInputElement;
    await waitFor(() => expect(client.isFetching()).toBe(0));
    fileInput.focus();
    const beforeEditorReads = api.get.mock.calls.length;
    const beforeEditorWrites = api.post.mock.calls.length;
    fireEvent(window, new Event('focus'));
    fireEvent(window, new Event('online'));
    fireEvent(document, new Event('visibilitychange'));
    await act(async () => vi.advanceTimersByTimeAsync(60_000));
    expect(api.get.mock.calls).toHaveLength(beforeEditorReads);
    expect(api.post.mock.calls).toHaveLength(beforeEditorWrites);
    expect(screen.getByLabelText(fileLabel)).toBe(fileInput);
    expect(document.activeElement).toBe(fileInput);
    expect(fileInput.files?.[0]).toBe(FILE);
    expect(within(fileInput.parentElement!).getByText(FILE.name)).toBeTruthy();
    const action = kind === 'award' ? COPY.SUBMIT : 'Record vesting';
    const close = kind === 'award' ? 'Cancel (award preparation)' : `Cancel (vesting for ${AWARD_REQUEST.name})`;
    const heldClose = kind === 'award' ? close : 'Cancel (vesting recovery)';
    const url = kind === 'award' ? URLS.REGISTER_AWARDS : URLS.REGISTER_AWARD_VESTINGS;
    const failure = kind === 'award' ? /Employee awards could not be loaded/ : /Vesting events could not be loaded/;
    fireEvent.click(screen.getByRole('button', { name: action }));
    await screen.findByText(failure);
    const retained = submissions(url)[0];
    expect((screen.getByRole('button', { name: heldClose }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.queryByRole('button', { name: action })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Try again', description: failure }));
    await waitFor(() =>
      expect(
        (screen.getByRole('button', { name: 'Try again', description: failure }) as HTMLButtonElement).disabled,
      ).toBe(false),
    );
    expect(submissions(url)).toEqual([retained]);
    appointments = [{ ...APPOINTMENT, capabilities: ['read_register'] }];
    failedRead = null;
    fireEvent.click(screen.getByRole('button', { name: 'Try again', description: failure }));
    await waitFor(() =>
      expect((screen.getByRole('button', { name: action }) as HTMLButtonElement).disabled).toBe(false),
    );
    expect(screen.getByRole('button', { name: close })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: action }));
    await waitFor(() => expect(screen.queryByRole('button', { name: close })).toBeNull());
    expect(submissions(url)).toEqual([retained]);
    expect(submissions(URLS.REGISTER_EVIDENCE)).toHaveLength(kind === 'award' ? 1 : 2);
    appointments = [APPOINTMENT];
    await client.refetchQueries({ queryKey: ownAppointmentsKey(OWNER) });
  }
  expect(awards[0]).toEqual(
    expect.objectContaining({ vestedShares: '100', issuedShares: '0', availableShares: '100' }),
  );
  expect((await screen.findByRole('link', { name: 'Issue vested shares' })).getAttribute('href')).toBe(
    `/company/ledger?company=${APPOINTMENT.company}#issue`,
  );
  expect(submissions(URLS.REGISTER_GRANTS)).toHaveLength(0);
  expect(screen.getByRole('img', { name: /0 unvested, 100 vested, awaiting issue, 0 issued from award/ })).toBeTruthy();
  view.unmount();
  client.removeQueries({ queryKey: registerClassesKey(OWNER) });
  client.removeQueries({ queryKey: registerHoldersKey(OWNER) });
  const post = api.post.getMockImplementation()!;
  let retainedGrant: RegisterGrant | null = null;
  let slowReads = false;
  let grantsFailed = false;
  let allotmentsFailed = false;
  const delay = () => (slowReads ? new Promise((resolve) => setTimeout(resolve, 40)) : undefined);
  let preferencesFailed = false;
  let listed = true;
  let effectCount = 0;
  const siblingRegister = {
    ...REGISTER,
    token: { ...REGISTER.token, uuid: 'parallel-class', name: 'Preference shares', symbol: 'PRF' },
  };
  const get = api.get.getMockImplementation()!;
  api.get.mockImplementation(async (url, config) => {
    if (url === URLS.REGISTER_ALLOTMENTS && allotmentsFailed) throw new Error('Investor issues unavailable');
    if (url === '/api/user-preferences/') {
      if (preferencesFailed) throw new Error('Preferences unavailable');
      return { data: companyPreferences() };
    }
    if (url === URLS.REGISTER)
      return {
        data: {
          results: listed
            ? [
                { uuid: REGISTER.token.uuid, companyUuid: APPOINTMENT.company, companyName: APPOINTMENT.companyName },
                {
                  uuid: siblingRegister.token.uuid,
                  companyUuid: APPOINTMENT.company,
                  companyName: APPOINTMENT.companyName,
                },
                { uuid: 'other-class', companyUuid: 'other-company', companyName: 'Other Company' },
              ]
            : [{ uuid: 'other-class', companyUuid: 'other-company', companyName: 'Other Company' }],
          next: null,
        },
      };
    if (url === URLS.HOLDERS(REGISTER.token.uuid)) {
      await delay();
      return {
        data: {
          ...REGISTER,
          issuedSupply: retainedGrant?.registerEntry ? '10' : '0',
          totalHolders: retainedGrant?.registerEntry ? 1 : 0,
        },
      };
    }
    if (url === URLS.HOLDERS(siblingRegister.token.uuid)) return { data: siblingRegister };
    if (url === URLS.REGISTER_MEMBERS(siblingRegister.token.uuid))
      return { data: { members: [], awardRecipients: [] } };
    if (
      [URLS.REGISTER_AWARDS, URLS.REGISTER_GRANTS].includes(url) &&
      config?.params?.token === siblingRegister.token.uuid
    )
      return { data: { results: [], next: null } };
    if (url === URLS.REGISTER_GRANTS) {
      await delay();
      if (grantsFailed) throw new Error('Issues unavailable');
      return { data: { results: retainedGrant ? [retainedGrant] : [], next: null } };
    }
    if (awards.some((award) => url === URLS.REGISTER_AWARD(award.uuid)))
      return { data: awards.find((award) => url === URLS.REGISTER_AWARD(award.uuid)) };
    if (
      url === URLS.REGISTER_AWARDS ||
      url === URLS.REGISTER_AWARD_VESTINGS ||
      url === '/api/v1/company-authority/appointments/' ||
      url === URLS.REGISTER_MEMBERS(REGISTER.token.uuid)
    )
      return get(url, config);
    if (url.startsWith(URLS.REGISTER_AWARD_ENDS) || url.startsWith(URLS.REGISTER_AWARD_VESTING_REVERSALS))
      return get(url, config);
    if (url.startsWith('/api/v1/tokens/')) return { data: { results: [], next: null } };
    return get(url, config);
  });
  api.post.mockImplementation(async (url, body) => {
    if (retainedGrant && url === URLS.REGISTER_GRANT_PREVIEW(retainedGrant.uuid))
      return {
        data: {
          ...retainedGrant,
          completeIssue: !!body.completeIssue,
          applyAppointment: body.applyAppointment ?? null,
          effectiveOn: retainedGrant.companyEventOn,
          previewDigest: 'b'.repeat(64),
          canDecide: true,
          unmetRequirements: [],
          registerSequence: 1,
          currentShares: '0',
          afterShares: '10',
          issuedSupply: '0',
          afterIssuedSupply: '10',
          awardPromisedShares: '100',
          awardVestedShares: '100',
          awardIssuedShares: '0',
          awardAvailableShares: '100',
        },
      };
    if (retainedGrant && url === URLS.REGISTER_GRANT_DECIDE(retainedGrant.uuid)) {
      const repeated = retainedGrant.decisions.some((row) => row.idempotencyKey === body.idempotencyKey);
      if (!repeated) {
        retainedGrant = {
          ...retainedGrant,
          decisions: [
            ...retainedGrant.decisions,
            {
              uuid: body.idempotencyKey,
              appointment: body.appointment,
              completeIssue: false,
              approvalAppointment: null,
              kind: body.kind,
              digest: body.previewDigest,
              idempotencyKey: body.idempotencyKey,
              reason: body.reason || '',
              decidedAt: '2026-10-11T00:00:00Z',
              decidedBy: 1,
              decidedByName: 'Synthetic Appointee',
            },
          ],
          stage: body.kind === 'apply' ? 'applied' : 'approved',
          ...(body.kind === 'apply'
            ? {
                status: 'applied',
                registerEntry: 'entry-award',
                effectiveOn: retainedGrant.companyEventOn,
                reviewedAt: '2026-10-11T00:00:00Z',
                reviewedBy: 1,
              }
            : {}),
        };
        if (body.kind === 'apply') {
          effectCount++;
          awards = [{ ...awards[0], issuedShares: '10', availableShares: '90', remainingUnissuedShares: '90' }];
          throw new Error('Issue committed but response interrupted');
        }
      }
      return { data: retainedGrant };
    }
    if (url !== URLS.REGISTER_GRANTS) return post(url, body);
    retainedGrant = {
      ...body,
      name: awards[0].recipientName,
      residentialAddress: awards[0].recipientResidentialAddress,
      uuid: body.operationId,
      company: APPOINTMENT.company,
      token: body.tokenId,
      preparingAppointment: body.appointment,
      providedBy: 'company',
      status: 'submitted',
      stage: 'submitted',
      acceptanceEvidence: null,
      acceptanceFingerprint: '',
      acceptanceSnapshot: {},
      evidenceFingerprint: 'a'.repeat(64),
      evidenceSnapshot: {},
      termsFingerprint: 'a'.repeat(64),
      termsSnapshot: {},
      preparedByName: 'Synthetic Preparer',
      submittedBy: 1,
      registerEntry: null,
      effectiveOn: null,
      reviewedBy: null,
      reviewedAt: null,
      rejectionReason: '',
      decisions: [],
      createdAt: '2026-10-07T00:00:00Z',
    };
    return { data: { ...retainedGrant, termsFingerprint: 'c'.repeat(64) } };
  });
  prepareCompanyClient(client);
  let canPrepare = true;
  const preparation = () => (
    <QueryClientProvider client={client}>
      <ApiClientProvider client={apiClient}>
        <GrantForm
          owner={OWNER}
          guard={() => {}}
          company={APPOINTMENT.company}
          token={REGISTER.token.uuid}
          people={[]}
          classLabel={REGISTER.token.name}
          member={awards[0].member}
          onMemberChange={() => {}}
          appointment={APPOINTMENT}
          blocked={false}
          canPrepare={canPrepare}
          onRefused={() => {}}
          onRecorded={() => {}}
          award={awards[0]}
        />
      </ApiClientProvider>
    </QueryClientProvider>
  );
  const preparedView = render(
    <QueryClientProvider client={client}>
      <ApiClientProvider client={apiClient}>
        <MemoryRouter
          initialEntries={[
            {
              pathname: '/company/ledger',
              hash: '#awards',
              state: { registerCompany: APPOINTMENT.company, registerToken: REGISTER.token.uuid },
            },
          ]}
        >
          <Routes>
            <Route path={DESTINATIONS.companyRegister.path} element={<CompanyRegisterPage />} />
            <Route path={DESTINATIONS.companyRegisterAward.path} element={<CompanyRegisterAwardPage />} />
          </Routes>
          <Link to={`/company/ledger?company=${APPOINTMENT.company}#issue`}>Open issue task</Link>
          <Link to={`/company/ledger?company=${APPOINTMENT.company}#awards`}>Return to ESS</Link>
        </MemoryRouter>
      </ApiClientProvider>
    </QueryClientProvider>,
  );
  await screen.findByRole('link', { name: AWARD_ROW });
  await waitFor(() => expect(screen.queryByText('Loading employee awards…')).toBeNull());
  await waitFor(() => expect(client.isFetching()).toBe(0));
  expect(screen.queryByRole('heading', { name: 'Preference shares · PRF' })).toBeNull();
  expect(screen.getAllByRole('button', { name: COPY.SUBMIT })).toHaveLength(1);
  const scopeClass = () => {
    const toggle = screen.getByRole('button', { name: 'Filters' });
    if (toggle.getAttribute('aria-expanded') !== 'true') fireEvent.click(toggle);
    return screen.getByRole('combobox', { name: 'Share class' }) as HTMLSelectElement;
  };
  expect(screen.queryByRole('combobox', { name: 'Share class' })).toBeNull();
  fireEvent.click(screen.getByRole('link', { name: 'Return to ESS' }));
  expect(await screen.findByRole('heading', { name: 'All share classes' })).toBeTruthy();
  const allClassesAward = await screen.findByRole('link', { name: AWARD_ROW });
  expect(allClassesAward.textContent).toContain('ORD');
  expect(allClassesAward.getAttribute('href')).toContain(REGISTER.token.uuid);
  expect(screen.queryByRole('button', { name: COPY.SUBMIT })).toBeNull();
  fireEvent.change(scopeClass(), { target: { value: siblingRegister.token.uuid } });
  expect(screen.queryByRole('combobox', { name: 'Share class' })).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Filters' }));
  expect(await screen.findByRole('heading', { name: 'Preference shares · PRF' })).toBeTruthy();
  expect(screen.queryByRole('heading', { name: 'Ordinary shares · ORD' })).toBeNull();
  expect(screen.getAllByRole('button', { name: COPY.SUBMIT })).toHaveLength(1);
  await waitFor(() => expect(client.isFetching()).toBe(0));
  fireEvent.change(scopeClass(), { target: { value: REGISTER.token.uuid } });
  await screen.findByRole('link', { name: AWARD_ROW });
  const ordinaryClass = screen.getByRole('heading', { name: 'Ordinary shares · ORD' }).closest('li')!;
  fireEvent.click(within(ordinaryClass).getByRole('button', { name: COPY.SUBMIT }));
  expect(scopeClass().disabled).toBe(true);
  const draftDocument = (await within(ordinaryClass).findByLabelText('Document')) as HTMLInputElement;
  fireEvent.change(draftDocument, { target: { files: [FILE] } });
  await waitFor(() => expect(client.isFetching()).toBe(0));
  draftDocument.focus();
  const beforeSharedAppointmentReads = api.get.mock.calls.length;
  const beforeSharedAppointmentWrites = api.post.mock.calls.length;
  fireEvent(window, new Event('focus'));
  fireEvent(window, new Event('online'));
  fireEvent(document, new Event('visibilitychange'));
  await act(async () => vi.advanceTimersByTimeAsync(60_000));
  expect(api.get.mock.calls).toHaveLength(beforeSharedAppointmentReads);
  expect(api.post.mock.calls).toHaveLength(beforeSharedAppointmentWrites);
  expect(within(ordinaryClass).getByLabelText('Document')).toBe(draftDocument);
  expect(document.activeElement).toBe(draftDocument);
  expect(draftDocument.files?.[0]).toBe(FILE);
  expect(within(draftDocument.parentElement!).getByText(FILE.name)).toBeTruthy();
  fireEvent.click(screen.getByRole('link', { name: 'Open issue task' }));
  expect(scopeClass().disabled).toBe(false);
  fireEvent.change(scopeClass(), { target: { value: siblingRegister.token.uuid } });
  expect(scopeClass().value).toBe(siblingRegister.token.uuid);
  fireEvent.click(screen.getByRole('link', { name: 'Return to ESS' }));
  expect(scopeClass().value).toBe(REGISTER.token.uuid);
  expect(scopeClass().disabled).toBe(true);
  expect(within(ordinaryClass).getByLabelText('Document')).toBe(draftDocument);
  expect(draftDocument.files?.[0]).toBe(FILE);
  fireEvent.click(within(ordinaryClass).getByRole('button', { name: 'Cancel (award preparation)' }));
  await waitFor(() => expect(client.isFetching()).toBe(0));
  const beforeHiddenTaskPoll = api.get.mock.calls.filter(([url]) => url === URLS.REGISTER_ALLOTMENTS).length;
  const beforeOtherClassPoll = api.get.mock.calls.filter(
    ([url, config]) => url === URLS.REGISTER_AWARDS && config?.params?.token === siblingRegister.token.uuid,
  ).length;
  await act(async () => vi.advanceTimersByTimeAsync(60_000));
  expect(api.get.mock.calls.filter(([url]) => url === URLS.REGISTER_ALLOTMENTS)).toHaveLength(beforeHiddenTaskPoll);
  expect(
    api.get.mock.calls.filter(
      ([url, config]) => url === URLS.REGISTER_AWARDS && config?.params?.token === siblingRegister.token.uuid,
    ),
  ).toHaveLength(beforeOtherClassPoll);
  await openAward();
  fireEvent.click(await screen.findByRole('link', { name: 'Issue vested shares' }));
  let issues = within(await screen.findByRole('region', { name: 'Share issue workflow' }));
  expect(screen.queryByRole('button', { name: 'Refresh grants' })).toBeNull();
  expect((issues.getByRole('radio', { name: 'Non-paid issue' }) as HTMLInputElement).checked).toBe(true);
  expect(await issues.findByText(AWARD_REQUEST.name!)).toBeTruthy();
  expect(issues.queryByRole('combobox', { name: 'Issue to' })).toBeNull();
  const fillGrant = () => {
    for (const [label, value] of [
      [GRANT.SHARES, '10'],
      [GRANT.COMPANY_EVENT_ON, '2026-10-06'],
      [GRANT.DIRECTOR, 'Synthetic Director'],
      [GRANT.AUTHORITY_REFERENCE, 'Synthetic resolution'],
      [GRANT.REASON, 'Issue recorded vested shares'],
    ])
      fireEvent.change(screen.getByLabelText(label), { target: { value } });
    fireEvent.change(screen.getByLabelText(GRANT.AUTHORITY_DOCUMENT), { target: { files: [FILE] } });
  };
  expect(screen.queryByLabelText(GRANT.TERMS_DOCUMENT)).toBeNull();
  expect((screen.getByLabelText(GRANT.COMPANY_EVENT_ON) as HTMLInputElement).value).toBe('');
  fillGrant();
  const beforeDraftPoll = api.get.mock.calls.filter(([url]) => url === URLS.REGISTER_GRANTS).length;
  await act(async () => vi.advanceTimersByTimeAsync(60_000));
  expect(api.get.mock.calls.filter(([url]) => url === URLS.REGISTER_GRANTS)).toHaveLength(beforeDraftPoll);
  expect(((await screen.findByLabelText(GRANT.SHARES)) as HTMLInputElement).value).toBe('10');
  expect((screen.getByLabelText(GRANT.COMPANY_EVENT_ON) as HTMLInputElement).value).toBe('2026-10-06');
  expect(submissions(URLS.REGISTER_GRANTS)).toHaveLength(0);
  fireEvent.change(screen.getByLabelText(GRANT.COMPANY_EVENT_ON), { target: { value: '' } });
  const nextGrant = () => fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  nextGrant();
  expect(document.activeElement).toBe(screen.getByText('Before continuing:').parentElement);
  expect(screen.getByLabelText(GRANT.COMPANY_EVENT_ON).getAttribute('aria-invalid')).toBe('true');
  fireEvent.change(screen.getByLabelText(GRANT.COMPANY_EVENT_ON), { target: { value: '2026-10-06' } });
  nextGrant();
  const agreementDetails = issues.getByRole('button', { name: 'Show award record details' });
  expect(agreementDetails.getAttribute('aria-expanded')).toBe('false');
  fireEvent.click(agreementDetails);
  expect((screen.getByLabelText(GRANT.TERMS_ON) as HTMLInputElement).value).toBe(awards[0].termsOn);
  expect((screen.getByLabelText(GRANT.TERMS) as HTMLTextAreaElement).disabled).toBe(true);
  fireEvent.click(agreementDetails);
  nextGrant();
  fireEvent.click(screen.getByRole('button', { name: 'Prepare issue' }));
  const recover = await screen.findByRole('button', { name: 'Recover preparation (original grant)' });
  await waitFor(() => expect((recover as HTMLButtonElement).disabled).toBe(false));
  const original = submissions(URLS.REGISTER_GRANTS)[0];
  expect(original).toEqual(
    expect.objectContaining({
      award: awards[0].uuid,
      member: awards[0].member,
      shares: '10',
      termsEvidence: awards[0].agreementEvidence,
      companyEventOn: '2026-10-06',
      newMember: false,
    }),
  );
  expect(screen.getByLabelText(GRANT.SHARES).matches(':disabled')).toBe(true);
  const retainedAward = awards[0];
  const retainedReceipt = retainedGrant!;
  awards = [{ ...retainedAward, agreementEvidence: 'changed-agreement', agreementFingerprint: 'd'.repeat(64) }];
  retainedGrant = { ...retainedReceipt, termsFingerprint: 'c'.repeat(64) };
  appointments = [{ ...APPOINTMENT, capabilities: ['read_register'] }];
  await act(async () => client.refetchQueries({ queryKey: ownAppointmentsKey(OWNER) }));
  await waitFor(() => expect((recover as HTMLButtonElement).disabled).toBe(false));
  fireEvent.click(recover);
  await issues.findByRole('alert');
  expect(submissions(URLS.REGISTER_GRANTS)).toEqual([original]);
  retainedGrant = retainedReceipt;
  slowReads = true;
  fireEvent.click(recover);
  const awardIssue = `${AWARD_REQUEST.name}, 10 shares. Show details and documents`;
  await issues.findByRole('button', { name: awardIssue });
  const awardIssueRecord = () => issues.getByRole('button', { name: awardIssue }).closest('li')!;
  const shownStatus = (label: string) =>
    within(awardIssueRecord())
      .getAllByText(label)
      .filter((node) => !node.closest('[hidden]'));
  expect(shownStatus('Prepared')).toHaveLength(1);
  await waitFor(() =>
    expect(issues.queryByRole('button', { name: 'Recover preparation (original grant)' })).toBeNull(),
  );
  slowReads = false;
  expect(submissions(URLS.REGISTER_GRANTS)).toEqual([original]);
  expect(submissions(URLS.REGISTER_EVIDENCE)).toHaveLength(3);
  awards = [retainedAward];
  appointments = [APPOINTMENT];
  await act(async () => client.refetchQueries({ queryKey: ownAppointmentsKey(OWNER) }));
  expect(submissions(URLS.REGISTER_GRANT_PREVIEW(retainedReceipt.uuid))).toHaveLength(0);
  expect(screen.queryByRole('region', { name: 'Review share issue' })).toBeNull();
  expect(awards[0].issuedShares).toBe('0');
  expect(screen.queryByRole('combobox', { name: 'Company' })).toBeNull();
  expect(scopeClass().value).toBe(REGISTER.token.uuid);
  fireEvent.click(screen.getByRole('link', { name: 'Return to ESS' }));
  await openAward();
  expect(screen.getByRole('heading', { name: 'Non-paid issues from this award' })).toBeTruthy();
  fireEvent.click(screen.getByRole('link', { name: /^10 shares \(prepared/ }));
  issues = within(await screen.findByRole('region', { name: 'Share issue workflow' }));
  await waitFor(() => expect(document.activeElement).toBe(awardIssueRecord()));
  expect(screen.queryByRole('button', { name: /^Record issue [(]grant/ })).toBeNull();
  for (const label of ['Approve', 'Record issue']) {
    const opener = () =>
      screen.getByRole('button', {
        name: new RegExp(`^${label === 'Approve' ? 'Review and approve' : label} [(]grant`),
      });
    fireEvent.click(opener());
    let review = await screen.findByRole('region', { name: 'Review share issue' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(issues.queryByRole('button', { name: 'Prepare (issue)' })).toBeNull();
    expect(document.activeElement).toBe(within(review).getByRole('heading', { name: 'Review share issue' }));
    expect(scopeClass().disabled).toBe(true);
    if (label === 'Approve') {
      expect(await within(review).findByRole('button', { name: 'Approve and issue' })).toBeTruthy();
      expect(submissions(URLS.REGISTER_GRANT_PREVIEW(retainedGrant!.uuid))).toEqual([
        {
          kind: 'approve',
          appointment: APPOINTMENT.uuid,
          reason: '',
          completeIssue: true,
          applyAppointment: APPOINTMENT.uuid,
        },
      ]);
      appointments = [{ ...APPOINTMENT, capabilities: ['approve'] }];
      await act(async () => client.refetchQueries({ queryKey: ownAppointmentsKey(OWNER) }));
      const changed = await within(review).findByRole('button', { name: 'Approve' });
      await waitFor(() => expect(changed.matches(':disabled')).toBe(true));
      fireEvent.click(within(review).getByRole('button', { name: 'Cancel' }));
      await waitFor(() => expect(screen.queryByRole('region', { name: 'Review share issue' })).toBeNull());
      await waitFor(() => expect(document.activeElement).toBe(opener()));
      expect(submissions(URLS.REGISTER_GRANT_DECIDE(retainedGrant!.uuid))).toHaveLength(0);
      fireEvent.click(opener());
      review = await screen.findByRole('region', { name: 'Review share issue' });
      expect(within(review).getByText('Approval alone does not issue shares.')).toBeTruthy();
    }
    const confirm = within(review).getByRole('button', { name: label });
    await within(review).findByText(formatDate('2026-10-06'));
    await waitFor(() => expect((confirm as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(confirm);
    if (label === 'Approve') {
      await waitFor(() => expect(shownStatus('Approved')).toHaveLength(1));
      expect(effectCount).toBe(0);
      expect(awards[0].issuedShares).toBe('0');
      expect(screen.queryByRole('button', { name: /^Record issue [(]grant/ })).toBeNull();
      appointments = [{ ...APPOINTMENT, capabilities: ['apply'] }];
      await act(async () => client.refetchQueries({ queryKey: ownAppointmentsKey(OWNER) }));
      await screen.findByRole('button', { name: /^Record issue [(]grant/ });
    }
  }
  const uncertainReview = await screen.findByRole('region', { name: 'Review share issue' });
  await within(uncertainReview).findByRole('button', { name: 'Recover receipt (original decision)' });
  const cancelUncertain = within(uncertainReview).getByRole('button', { name: 'Cancel' });
  await waitFor(() => expect(cancelUncertain.matches(':disabled')).toBe(false));
  fireEvent.click(cancelUncertain);
  await screen.findByRole('button', { name: /^Recover record issue receipt/ });
  const originalIssue = submissions(URLS.REGISTER_GRANT_DECIDE(retainedGrant!.uuid)).filter(
    (row) => row.kind === 'apply',
  )[0];
  expect(scopeClass().disabled).toBe(true);
  preferencesFailed = true;
  await act(async () => client.refetchQueries({ queryKey: USER_PREFERENCES_QUERY_KEY, exact: true }));
  expect(client.getQueryState(USER_PREFERENCES_QUERY_KEY)?.status).toBe('error');
  await waitFor(() => {
    expect(screen.getByText('Your account could not be loaded.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Recover record issue receipt/ })).toBeNull();
    expect(document.body.textContent).not.toContain(AWARD_REQUEST.name);
    expect(screen.queryByRole('region', { name: 'Review share issue' })).toBeNull();
  });
  listed = false;
  await act(async () =>
    client.refetchQueries({
      queryKey: [...registerKey(OWNER), 'classes'],
      exact: true,
    }),
  );
  expect(screen.queryByRole('dialog')).toBeNull();
  appointments = [{ ...APPOINTMENT, capabilities: ['read_register'] }];
  preferencesFailed = false;
  listed = true;
  await act(async () => client.refetchQueries({ queryKey: USER_PREFERENCES_QUERY_KEY, exact: true }));
  await act(async () =>
    client.refetchQueries({
      queryKey: [...registerKey(OWNER), 'classes'],
      exact: true,
    }),
  );
  const beforeFocusRead = api.get.mock.calls.filter(([url]) => url === URLS.REGISTER_GRANTS).length;
  fireEvent(window, new Event('focus'));
  expect(api.get.mock.calls.filter(([url]) => url === URLS.REGISTER_GRANTS)).toHaveLength(beforeFocusRead);
  await act(async () => {
    await client.refetchQueries({ queryKey: ownAppointmentsKey(OWNER), exact: true });
    await client.invalidateQueries({ queryKey: grantsKey(OWNER, REGISTER.token.uuid), exact: true });
  });
  await waitFor(() => expect(client.isFetching()).toBe(0));
  slowReads = true;
  fireEvent.click(await screen.findByRole('button', { name: /^Recover record issue receipt/ }));
  await issues.findByRole('heading', { name: 'Issued · 1' });
  await waitFor(() => expect(screen.queryByRole('button', { name: /^Recover record issue receipt/ })).toBeNull());
  await waitFor(() => expect(scopeClass().disabled).toBe(false));
  slowReads = false;
  expect(submissions(URLS.REGISTER_GRANT_DECIDE(retainedGrant!.uuid)).filter((row) => row.kind === 'apply')).toEqual([
    originalIssue,
    originalIssue,
  ]);
  expect(effectCount).toBe(1);
  expect(awards[0].issuedShares).toBe('10');
  expect(awards[0].availableShares).toBe('90');
  retainedGrant = { ...retainedGrant!, companyEventOn: null };
  allotmentsFailed = true;
  await waitFor(() => expect(client.isFetching()).toBe(0));
  const beforeChangedHoldingsRead = api.get.mock.calls.filter(
    ([url]) => url === URLS.HOLDERS(REGISTER.token.uuid),
  ).length;
  const beforeAutomaticRead = api.get.mock.calls.filter(([url]) => url === URLS.REGISTER_GRANTS).length;
  const visibility = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
  fireEvent(document, new Event('visibilitychange'));
  await act(async () => vi.advanceTimersByTimeAsync(60_000));
  expect(api.get.mock.calls.filter(([url]) => url === URLS.REGISTER_GRANTS)).toHaveLength(beforeAutomaticRead);
  visibility.mockReturnValue(false);
  fireEvent(document, new Event('visibilitychange'));
  expect(api.get.mock.calls.filter(([url]) => url === URLS.REGISTER_GRANTS)).toHaveLength(beforeAutomaticRead);
  await act(async () => {
    await client.refetchQueries({ queryKey: ownAppointmentsKey(OWNER), exact: true });
    await Promise.all(
      [grantsKey(OWNER, REGISTER.token.uuid), allotmentsKey(OWNER, REGISTER.token.uuid)].map((queryKey) =>
        client.invalidateQueries({ queryKey, exact: true }),
      ),
    );
    await client.invalidateQueries({ queryKey: registerHoldersKey(OWNER) });
  });
  await waitFor(() => expect(within(awardIssueRecord()).getByText('Employee award · Date not recorded')).toBeTruthy());
  await issues.findByText('External allotments could not be loaded.');
  await waitFor(() =>
    expect(api.get.mock.calls.filter(([url]) => url === URLS.HOLDERS(REGISTER.token.uuid)).length).toBeGreaterThan(
      beforeChangedHoldingsRead,
    ),
  );
  allotmentsFailed = false;
  const beforeVisiblePoll = api.get.mock.calls.filter(([url]) => url === URLS.REGISTER_GRANTS).length;
  await act(async () => vi.advanceTimersByTimeAsync(60_000));
  expect(api.get.mock.calls.filter(([url]) => url === URLS.REGISTER_GRANTS)).toHaveLength(beforeVisiblePoll);
  await act(async () => {
    await client.refetchQueries({ queryKey: ownAppointmentsKey(OWNER), exact: true });
    await Promise.all(
      [grantsKey(OWNER, REGISTER.token.uuid), allotmentsKey(OWNER, REGISTER.token.uuid)].map((queryKey) =>
        client.invalidateQueries({ queryKey, exact: true }),
      ),
    );
    await client.invalidateQueries({ queryKey: registerHoldersKey(OWNER) });
  });
  await waitFor(() => expect(client.isFetching()).toBe(0));
  expect(issues.queryByText('External allotments could not be loaded.')).toBeNull();
  const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  const beforeOfflinePoll = api.get.mock.calls.filter(([url]) => url === URLS.REGISTER_GRANTS).length;
  await act(async () => vi.advanceTimersByTimeAsync(60_000));
  expect(api.get.mock.calls.filter(([url]) => url === URLS.REGISTER_GRANTS)).toHaveLength(beforeOfflinePoll);
  grantsFailed = true;
  online.mockReturnValue(true);
  fireEvent(window, new Event('online'));
  expect(api.get.mock.calls.filter(([url]) => url === URLS.REGISTER_GRANTS)).toHaveLength(beforeOfflinePoll);
  await act(async () => {
    await client.refetchQueries({ queryKey: ownAppointmentsKey(OWNER), exact: true });
    await Promise.all(
      [grantsKey(OWNER, REGISTER.token.uuid), allotmentsKey(OWNER, REGISTER.token.uuid)].map((queryKey) =>
        client.invalidateQueries({ queryKey, exact: true }),
      ),
    );
    await client.invalidateQueries({ queryKey: registerHoldersKey(OWNER) });
  });
  await issues.findByText('Non-paid issues could not be loaded.');
  expect(issues.queryByRole('heading', { name: 'Issued · 1' })).toBeNull();
  grantsFailed = false;
  fireEvent.click(
    issues.getByRole('button', { name: 'Try again', description: 'Non-paid issues could not be loaded.' }),
  );
  await issues.findByRole('heading', { name: 'Issued · 1' });
  expect(effectCount).toBe(1);
  expect(within(screen.getByText('Ledger date').parentElement!).getByText(formatDate('2026-10-06'))).toBeTruthy();
  fireEvent.click(screen.getByRole('link', { name: 'Return to ESS' }));
  await openAward();
  await waitFor(() =>
    expect(within(screen.getByText('Issued from award').parentElement!).getByText('10 shares')).toBeTruthy(),
  );
  expect(within(screen.getByText('Vested, awaiting issue').parentElement!).getByText('90 shares')).toBeTruthy();
  expect(screen.queryByRole('heading', { name: 'Non-paid issues from this award' })).toBeNull();
  preparedView.unmount();
  const beforeClosedPoll = api.get.mock.calls.filter(([url]) => url === URLS.REGISTER_GRANTS).length;
  await act(async () => vi.advanceTimersByTimeAsync(60_000));
  expect(api.get.mock.calls.filter(([url]) => url === URLS.REGISTER_GRANTS)).toHaveLength(beforeClosedPoll);
  api.post.mockClear();
  retainedGrant = null;
  canPrepare = true;
  api.post.mockImplementation(async (url, body) => {
    if (url !== URLS.REGISTER_GRANTS) return post(url, body);
    if (submissions(url).length === 1) throw new Error('Preparation response interrupted');
    throw { response: { status: 403 } };
  });
  const refusedView = render(preparation());
  fillGrant();
  nextGrant();
  nextGrant();
  fireEvent.click(screen.getByRole('button', { name: 'Prepare issue' }));
  const absentRecover = await screen.findByRole('button', { name: 'Recover preparation (original grant)' });
  await waitFor(() => expect((absentRecover as HTMLButtonElement).disabled).toBe(false));
  const absentOriginal = submissions(URLS.REGISTER_GRANTS)[0];
  canPrepare = false;
  refusedView.rerender(preparation());
  const beforeLookup = api.get.mock.calls.filter(([url]) => url === URLS.REGISTER_GRANTS).length;
  fireEvent.click(absentRecover);
  await screen.findByText(/The original grant was not recorded and the request was refused/);
  expect(screen.queryByRole('button', { name: 'Recover preparation (original grant)' })).toBeNull();
  expect(submissions(URLS.REGISTER_GRANTS)).toEqual([absentOriginal, absentOriginal]);
  expect(api.get.mock.calls.filter(([url]) => url === URLS.REGISTER_GRANTS)).toHaveLength(beforeLookup + 2);
  expect(submissions(URLS.REGISTER_EVIDENCE)).toHaveLength(1);
  expect(awards[0].issuedShares).toBe('10');
  refusedView.unmount();
  appointments = [APPOINTMENT];
  api.post.mockImplementation(async (url, body) => {
    if (url === URLS.REGISTER_AWARD_ENDS) {
      const event = endFrom(body);
      ends = [...ends, event];
      awards = [{ ...awards[0], endedVestedShares: '20', availableShares: '70', remainingUnissuedShares: '70' }];
      throw new Error('Ending response interrupted');
    }
    if (url === URLS.REGISTER_AWARD_VESTING_REVERSALS) {
      const event = vestingReversalFrom(body, awards[0].uuid);
      reversals = [event];
      awards = [{ ...awards[0], vestedShares: '90', availableShares: '60', unvestedRemainingShares: '10' }];
      return { data: { ...event, reversedShares: '11' } };
    }
    return post(url, body);
  });
  const changes = show();
  await act(async () => client.refetchQueries({ queryKey: ownAppointmentsKey(OWNER) }));
  await openAward();
  const ending = await screen.findByRole('button', { name: COPY.END });
  await waitFor(() => expect((ending as HTMLButtonElement).disabled).toBe(false));
  fireEvent.click(ending);
  expect((screen.getByLabelText(COPY.COMPANY_EVENT_ON) as HTMLInputElement).value).toBe('');
  fireEvent.change(screen.getByLabelText(COPY.END_VESTED), { target: { value: '91' } });
  fireEvent.change(screen.getByLabelText(COPY.COMPANY_EVENT_ON), { target: { value: '2026-10-12' } });
  fireEvent.change(screen.getByLabelText(COPY.REASON), {
    target: { value: 'Company ends part of unissued vested rights' },
  });
  fireEvent.change(screen.getByLabelText(COPY.ADJUSTMENT_DOCUMENT), { target: { files: [FILE] } });
  const changeDocument = screen.getByLabelText(COPY.ADJUSTMENT_DOCUMENT) as HTMLInputElement;
  await waitFor(() => expect(client.isFetching()).toBe(0));
  changeDocument.focus();
  const beforeChangeReads = api.get.mock.calls.length;
  const beforeChangeWrites = api.post.mock.calls.length;
  fireEvent(window, new Event('focus'));
  fireEvent(window, new Event('online'));
  await act(async () => vi.advanceTimersByTimeAsync(60_000));
  expect(api.get.mock.calls).toHaveLength(beforeChangeReads);
  expect(api.post.mock.calls).toHaveLength(beforeChangeWrites);
  expect(screen.getByLabelText(COPY.ADJUSTMENT_DOCUMENT)).toBe(changeDocument);
  expect(document.activeElement).toBe(changeDocument);
  expect(changeDocument.files?.[0]).toBe(FILE);
  expect(within(changeDocument.parentElement!).getByText(FILE.name)).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: COPY.END }));
  expect(document.activeElement).toBe(screen.getByText('Before continuing:').parentElement);
  expect(screen.getByLabelText(COPY.END_VESTED).getAttribute('aria-invalid')).toBe('true');
  fireEvent.change(screen.getByLabelText(COPY.END_VESTED), { target: { value: '20' } });
  fireEvent.click(screen.getByRole('button', { name: COPY.END }));
  await screen.findByRole('alert');
  const endRequest = submissions(URLS.REGISTER_AWARD_ENDS)[0];
  expect(endRequest).toEqual(
    expect.objectContaining({
      award: awards[0].uuid,
      unvestedShares: '0',
      vestedShares: '20',
      companyEventOn: '2026-10-12',
    }),
  );
  appointments = [{ ...APPOINTMENT, capabilities: ['read_register'] }];
  await act(async () => client.refetchQueries({ queryKey: ownAppointmentsKey(OWNER) }));
  await waitFor(() =>
    expect((screen.getByRole('button', { name: COPY.END }) as HTMLButtonElement).disabled).toBe(false),
  );
  expect((screen.getByLabelText(COPY.END_VESTED).closest('fieldset') as HTMLFieldSetElement).disabled).toBe(true);
  mismatchedEndReceipt = true;
  fireEvent.click(screen.getByRole('button', { name: COPY.END }));
  await waitFor(() =>
    expect((screen.getByRole('button', { name: COPY.END }) as HTMLButtonElement).disabled).toBe(false),
  );
  expect(screen.getByRole('alert')).toBeTruthy();
  expect(submissions(URLS.REGISTER_AWARD_ENDS)).toEqual([endRequest]);
  expect(screen.getByLabelText(COPY.END_VESTED)).toBeTruthy();
  mismatchedEndReceipt = false;
  fireEvent.click(screen.getByRole('button', { name: COPY.END }));
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: `Cancel (entitlement change for ${AWARD_REQUEST.name})` })).toBeNull(),
  );
  expect(submissions(URLS.REGISTER_AWARD_ENDS)).toEqual([endRequest]);
  appointments = [APPOINTMENT];
  await act(async () => client.refetchQueries({ queryKey: ownAppointmentsKey(OWNER) }));
  const correct = await screen.findByRole('button', { name: /^Correct \(/ });
  await waitFor(() => expect((correct as HTMLButtonElement).disabled).toBe(false));
  fireEvent.click(correct);
  fireEvent.change(screen.getByLabelText(COPY.REVERSED_SHARES), { target: { value: '10' } });
  fireEvent.change(screen.getByLabelText(COPY.COMPANY_EVENT_ON), { target: { value: '2026-10-13' } });
  fireEvent.change(screen.getByLabelText(COPY.REASON), { target: { value: 'Correct the original vesting quantity' } });
  fireEvent.change(screen.getByLabelText(COPY.ADJUSTMENT_DOCUMENT), { target: { files: [FILE] } });
  fireEvent.click(screen.getByRole('button', { name: COPY.REVERSE }));
  await screen.findByRole('alert');
  const reversalRequest = submissions(URLS.REGISTER_AWARD_VESTING_REVERSALS)[0];
  expect(reversalRequest).toEqual(
    expect.objectContaining({ vesting: events[0].uuid, reversedShares: '10', companyEventOn: '2026-10-13' }),
  );
  fireEvent.click(screen.getByRole('button', { name: COPY.REVERSE }));
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: `Cancel (entitlement change for ${AWARD_REQUEST.name})` })).toBeNull(),
  );
  expect(submissions(URLS.REGISTER_AWARD_VESTING_REVERSALS)).toEqual([reversalRequest]);
  expect(awards[0]).toEqual(
    expect.objectContaining({
      shares: '100',
      vestedShares: '90',
      issuedShares: '10',
      availableShares: '60',
      endedVestedShares: '20',
      remainingUnissuedShares: '70',
    }),
  );
  expect(events[0].shares).toBe('100');
  expect(screen.getByRole('img', { name: /20 vested rights ended/ })).toBeTruthy();
  changes.unmount();
});

it('keeps awards stable until entry or an explicit read and preserves guarded original-request recovery', async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
  awards = [awardFrom(AWARD_REQUEST)];
  let view = show();
  await screen.findByRole('link', { name: AWARD_ROW });
  await waitFor(() => expect(client.isFetching()).toBe(0));
  expect(screen.queryByRole('button', { name: 'Refresh awards' })).toBeNull();
  const firstRead = api.get.mock.calls.length;
  await act(async () => {
    await vi.advanceTimersByTimeAsync(180_000);
    focusManager.setFocused(false);
    focusManager.setFocused(true);
    onlineManager.setOnline(false);
    onlineManager.setOnline(true);
    fireEvent(window, new Event('focus'));
    fireEvent(window, new Event('online'));
    fireEvent(document, new Event('visibilitychange'));
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  expect(api.get.mock.calls).toHaveLength(firstRead);
  expect(screen.getByRole('link', { name: AWARD_ROW })).toBeTruthy();
  view.rerender(awardView(undefined, false));
  view.rerender(awardView());
  await waitFor(() => expect(api.get.mock.calls.length).toBeGreaterThan(firstRead));
  await waitFor(() => expect(client.isFetching()).toBe(0));
  const readCycle = api.get.mock.calls.slice(firstRead).map(([url]) => url);
  expect(readCycle[0]).toBe('/api/v1/company-authority/appointments/');
  expect(readCycle.indexOf(URLS.REGISTER_AWARDS)).toBeGreaterThan(0);
  const entryRead = api.get.getMockImplementation()!;
  for (const delayed of ['/api/v1/company-authority/appointments/', URLS.REGISTER_AWARDS]) {
    await act(async () => vi.advanceTimersByTimeAsync(180_000));
    let release = () => {};
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    api.get.mockImplementation(async (url, config) => {
      if (url === delayed) await pending;
      return entryRead(url, config);
    });
    const beforeDelayed = api.get.mock.calls.filter(([url]) => url === delayed).length;
    const beforeHiddenAwards = api.get.mock.calls.filter(([url]) => url === URLS.REGISTER_AWARDS).length;
    view.rerender(awardView(undefined, false));
    view.rerender(awardView());
    await act(async () => new Promise((resolve) => setTimeout(resolve, 0)));
    expect(api.get.mock.calls.filter(([url]) => url === delayed)).toHaveLength(beforeDelayed + 1);
    view.rerender(awardView(undefined, false));
    await act(async () => release());
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(api.get.mock.calls.filter(([url]) => url === URLS.REGISTER_AWARDS)).toHaveLength(
      beforeHiddenAwards + (delayed === URLS.REGISTER_AWARDS ? 1 : 0),
    );
    api.get.mockImplementation(entryRead);
    view.unmount();
    view = render(awardView(undefined, false));
    await waitFor(() => expect(client.isFetching()).toBe(0));
    await screen.findByRole('link', { name: AWARD_ROW });
  }
  const beforeRevokedRead = api.get.mock.calls.filter(([url]) => url === URLS.REGISTER_AWARDS).length;
  appointments = [{ ...APPOINTMENT, capabilities: ['finance'] }];
  await act(async () => client.refetchQueries({ queryKey: ownAppointmentsKey(OWNER), exact: true }));
  await waitFor(() => expect(screen.queryByRole('link', { name: AWARD_ROW })).toBeNull());
  expect(api.get.mock.calls.filter(([url]) => url === URLS.REGISTER_AWARDS)).toHaveLength(beforeRevokedRead);
  appointments = [APPOINTMENT];
  await act(async () => client.refetchQueries({ queryKey: ownAppointmentsKey(OWNER), exact: true }));
  view.rerender(awardView());
  await waitFor(() => expect(client.isFetching()).toBe(0));
  await openAward();
  const open = await screen.findByRole('button', { name: 'Record vesting' });
  await waitFor(() => expect((open as HTMLButtonElement).disabled).toBe(false));
  fireEvent.click(open);
  fireEvent.change(screen.getByLabelText('Shares in this event'), { target: { value: '50' } });
  fireEvent.change(screen.getByLabelText('Document'), { target: { files: [FILE] } });
  const vestingDocument = screen.getByLabelText('Document') as HTMLInputElement;
  await waitFor(() => expect(client.isFetching()).toBe(0));
  vestingDocument.focus();
  const beforeDraftRead = api.get.mock.calls.length;
  const beforeDraftWrites = api.post.mock.calls.length;
  await act(async () => {
    await vi.advanceTimersByTimeAsync(180_000);
    focusManager.setFocused(false);
    focusManager.setFocused(true);
    onlineManager.setOnline(false);
    onlineManager.setOnline(true);
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  expect(api.get.mock.calls).toHaveLength(beforeDraftRead);
  expect(api.post.mock.calls).toHaveLength(beforeDraftWrites);
  expect(screen.getByLabelText('Document')).toBe(vestingDocument);
  expect(document.activeElement).toBe(vestingDocument);
  expect(vestingDocument.files?.[0]).toBe(FILE);
  expect(within(vestingDocument.parentElement!).getByText(FILE.name)).toBeTruthy();
  expect((screen.getByLabelText('Shares in this event') as HTMLInputElement).value).toBe('50');
  expect(submissions(URLS.REGISTER_AWARD_VESTINGS)).toHaveLength(0);
  const post = api.post.getMockImplementation()!;
  api.post.mockImplementation(async (url, body) => {
    const response = await post(url, body);
    if (url === URLS.REGISTER_AWARD_VESTINGS) {
      failedRead = null;
      throw new Error('Vesting response interrupted');
    }
    return response;
  });
  fireEvent.click(screen.getByRole('button', { name: 'Record vesting' }));
  await screen.findByRole('alert');
  const original = submissions(URLS.REGISTER_AWARD_VESTINGS)[0];
  expect(awardHeld()).toBe(true);
  const beforeHeldRead = api.get.mock.calls.length;
  await act(async () => vi.advanceTimersByTimeAsync(60_000));
  expect(api.get.mock.calls).toHaveLength(beforeHeldRead);
  expect(submissions(URLS.REGISTER_AWARD_VESTINGS)).toEqual([original]);
  let preferencesFail = true;
  const heldRead = api.get.getMockImplementation()!;
  api.get.mockImplementation(async (url, config) => {
    if (url === '/api/user-preferences/' && preferencesFail) throw new Error('Preferences unavailable');
    return heldRead(url, config);
  });
  await act(async () => client.refetchQueries({ queryKey: USER_PREFERENCES_QUERY_KEY, exact: true }));
  await screen.findByText('Your account could not be loaded.');
  expect(document.body.textContent).not.toContain(AWARD_REQUEST.name!);
  expect((screen.getByRole('button', { name: 'Cancel (vesting recovery)' }) as HTMLButtonElement).disabled).toBe(true);
  preferencesFail = false;
  fireEvent.click(screen.getByRole('button', { name: 'Try again', description: 'Your account could not be loaded.' }));
  await screen.findByRole('heading', { name: AWARD_REQUEST.name! });
  api.get.mockImplementation(heldRead);
  let receiveFile: (value: { data: Blob }) => void = () => {};
  const download = new Promise<{ data: Blob }>((resolve) => {
    receiveFile = resolve;
  });
  const get = api.get.getMockImplementation()!;
  api.get.mockImplementation(async (url, config) =>
    url === URLS.REGISTER_AWARD_FILE(awards[0].uuid) ? download : get(url, config),
  );
  fireEvent.click(screen.getByRole('button', { name: /^Download \(agreement, award for/ }));
  await waitFor(() =>
    expect(api.get.mock.calls.some(([url]) => url === URLS.REGISTER_AWARD_FILE(awards[0].uuid))).toBe(true),
  );
  failedRead = 'award';
  await act(async () =>
    client.refetchQueries({ queryKey: [...awardsKey(OWNER, REGISTER.token.uuid), awards[0].uuid], exact: true }),
  );
  await screen.findByText(/This employee award could not be loaded/);
  expect(screen.queryByRole('heading', { name: AWARD_REQUEST.name! })).toBeNull();
  await act(async () => receiveFile({ data: new Blob(['private agreement'], { type: 'application/pdf' }) }));
  expect(api.save).not.toHaveBeenCalled();
  failedRead = null;
  fireEvent.click(
    screen.getByRole('button', { name: 'Try again', description: /This employee award could not be loaded/ }),
  );
  await screen.findByRole('heading', { name: AWARD_REQUEST.name! });
  appointments = [{ ...APPOINTMENT, capabilities: ['finance'] }];
  await act(async () => client.refetchQueries({ queryKey: ownAppointmentsKey(OWNER), exact: true }));
  await waitFor(() => expect(screen.queryByRole('heading', { name: AWARD_REQUEST.name! })).toBeNull());
  expect(screen.queryByText(AWARD_REQUEST.residentialAddress!)).toBeNull();
  expect(screen.queryByLabelText('Shares in this event')).toBeNull();
  expect(screen.queryByRole('button', { name: /^Download \(agreement, award for/ })).toBeNull();
  expect(screen.queryByRole('button', { name: COPY.SUBMIT })).toBeNull();
  expect(document.body.textContent).not.toContain(AWARD_REQUEST.name!);
  expect(screen.queryByRole('button', { name: new RegExp(AWARD_REQUEST.name!) })).toBeNull();
  expect((screen.getByRole('button', { name: 'Cancel (vesting recovery)' }) as HTMLButtonElement).disabled).toBe(true);
  expect(awardHeld()).toBe(true);
  appointments = [{ ...APPOINTMENT, capabilities: ['read_register'] }];
  await client.refetchQueries({ queryKey: ownAppointmentsKey(OWNER) });
  await screen.findByRole('heading', { name: AWARD_REQUEST.name! });
  const recover = await screen.findByRole('button', { name: 'Record vesting' });
  await waitFor(() => expect((recover as HTMLButtonElement).disabled).toBe(false));
  expect((screen.getByLabelText('Shares in this event').closest('fieldset') as HTMLFieldSetElement).disabled).toBe(
    true,
  );
  fireEvent.click(recover);
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: `Cancel (vesting for ${AWARD_REQUEST.name})` })).toBeNull(),
  );
  expect(submissions(URLS.REGISTER_AWARD_VESTINGS)).toEqual([original]);
  expect(submissions(URLS.REGISTER_EVIDENCE)).toHaveLength(1);
  expect(awardHeld()).toBe(false);
  expect(api.get.mock.calls.some(([url]) => url === URLS.REGISTER_AWARD_VESTING(original.operationId))).toBe(true);
});
