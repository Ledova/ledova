import { TestRouter } from '../../../testSupport/TestRouter';
import { cleanupAndClear } from '../../../testSupport/cleanup';
import { APPOINTMENTS, IMPORTS, LedgerLocation, PARTICULARS, REGISTER } from '../../../testSupport/ledger';

import {
  COMPANY_TOKEN_ENDPOINTS,
  COMPANY_ENDPOINTS,
  ApiClientProvider,
  DESTINATIONS,
  type RegisterImport,
  type RegisterImportPreparation,
  type RegisterEntry,
  type RegisterParticularsChange,
  type RegisterDecideRequest,
  REGISTER_PARTICULARS_COPY,
  formatDate,
  formatShortDate,
  type TokenHoldersResponse,
  type OwnCompanyAppointment,
  type RegisterTransferMember,
  type CompanyShareToken,
  type ClassRightsRevision,
  ownAppointmentsKey,
  readPeople,
  blankAllotment,
  blankMember,
  canOpenEmptyRegister,
  preparationProblems,
  memberRows,
  type MemberDraft,
  useNewShareClass,
} from '@ledova/shared';
import apiClient from '@services/apiClient';
import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import { Link, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import CompanyRegisterPage from '.';
import CompanyDashboardPage from '@pages/home';
import { CompanyContextProvider } from '@components/CompanyContextProvider';
import { LedgerNavigationProvider } from '@components/LedgerNavigationProvider';
import ShareClassPage from './detail';
import { ImportForm } from './detail/ImportForm';
import { APPOINTMENT as CURRENT_APPOINTMENT } from '../../../testSupport/company';
import { choose, companyRecord, companyPreferences, prepareCompanyClient } from '../../../testSupport/company';
import { client, editStep, installLedgerHarness, show } from '../../../testSupport/ledgerHarness';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() }));
vi.mock('@services/apiClient', () => ({ default: api }));
installLedgerHarness(api, <CompanyRegisterPage />, { shareState: true });

it('refuses a mirror draft with an invalid record date, invalid amounts or no current shareholder', () => {
  const manual: MemberDraft[] = [
    {
      ...blankMember(),
      name: 'Example Shareholder',
      residentialAddress: '1 Example Street, Sydney NSW 2000',
      enteredOn: '2020-01-01',
      shares: '600',
      allotments: [
        {
          ...blankAllotment(),
          allottedOn: '2015-01-01',
          shares: '400',
          amountPaid: '400',
          amountUnpaid: '0',
          shareReference: '1–400',
          certificateReference: 'CERT-001',
        },
        {
          ...blankAllotment(),
          allottedOn: '2016-01-01',
          shares: '200',
          amountPaid: '200',
          amountUnpaid: '0',
          beneficiallyHeld: false,
        },
      ],
    },
  ];
  expect(
    preparationProblems(
      {
        registerFile: null,
        asicFile: null,
        asAt: '2026-02-31',
        reference: 'Original company register',
        reason: 'Mirror',
        members: manual,
        former: [],
        statedTotal: '',
        statedCount: '',
      },
      '2026-10-14',
    ),
  ).toEqual(expect.arrayContaining([expect.stringMatching(/record date/)]));
  const emptyDraft = {
    registerFile: null,
    asicFile: null,
    asAt: '2026-10-14',
    reference: 'Company-provided share records',
    reason: 'Record an empty opening',
    members: [],
    former: [],
    statedTotal: '',
    statedCount: '',
  };
  expect(preparationProblems(emptyDraft, '2026-10-14', true)).toEqual([]);
  expect(preparationProblems({ ...emptyDraft, members: [{ ...manual[0], allotments: [] }] }, '2026-10-14')).toEqual([]);
  expect(preparationProblems({ ...emptyDraft, members: [{ ...manual[0], shares: '500' }] }, '2026-10-14')).toEqual([]);
  expect(memberRows([{ ...manual[0], allotments: [] }])[0].allotments).toEqual([]);
  const blankAmounts = {
    ...manual[0],
    allotments: [{ ...manual[0].allotments[0], amountPaid: '', amountUnpaid: '', fullyPaid: false }],
  };
  expect(preparationProblems({ ...emptyDraft, members: [blankAmounts] }, '2026-10-14')).toEqual([]);
  expect(memberRows([blankAmounts])[0].allotments[0]).toMatchObject({
    amountPaid: '0.00',
    amountUnpaid: '0.00',
    fullyPaid: true,
    shareReference: '1–400',
    certificateReference: 'CERT-001',
  });
  expect(
    preparationProblems(
      {
        ...emptyDraft,
        members: [{ ...manual[0], allotments: [{ ...manual[0].allotments[0], amountUnpaid: '-1' }] }],
      },
      '2026-10-14',
    ),
  ).toEqual(expect.arrayContaining([expect.stringMatching(/valid paid and unpaid amounts/)]));
  expect(preparationProblems(emptyDraft, '2026-10-14')).toContain('Add at least one current shareholder.');
  expect(preparationProblems({ ...emptyDraft, members: [blankMember()] }, '2026-10-14', true).length).toBeGreaterThan(
    0,
  );
  expect(
    preparationProblems(
      {
        ...emptyDraft,
        former: [
          {
            id: 'former',
            name: 'Earlier Member',
            residentialAddress: '1 Example Street',
            shares: '1',
            ceasedOn: '2026-01-01',
          },
        ],
      },
      '2026-10-14',
      true,
    ),
  ).toContain('Add at least one current shareholder.');
});

describe('ledger setup on one company register (steps share the register and run in order)', () => {
  let visibleClass = false;
  let createdClass = false;
  let opened = false;
  let firstPreparation = true;
  let failNextPreview = false;
  let interruptNextApply = false;
  let releaseApplyPreview: (() => void) | undefined;
  let releaseInterruptedApply: (() => void) | undefined;
  let proposal: RegisterImport | undefined;
  const retiredImports: RegisterImport[] = [];
  let historyEntries: RegisterEntry[] = [];
  let historyParticulars: RegisterParticularsChange[] = [];
  const attachment = new File(['%PDF-1.4 synthetic certificate'], 'share-certificate.pdf', { type: 'application/pdf' });
  const agreement = new File(['%PDF-1.4 synthetic agreement'], 'shareholder-agreement.pdf', {
    type: 'application/pdf',
  });
  const uploaded = new Map<string, { uuid: string; name: string; fileSize: number }>();
  let companyMembers: RegisterTransferMember[] = [
    {
      member: 'saved-person',
      name: 'Morgan Example',
      residentialAddress: '3 Sample Street, Sydney NSW 2000',
      currentShares: '0',
      enteredOn: null,
      lastCeasedOn: null,
      particularsRetained: true,
      onRegister: false,
      hasAwards: false,
    },
  ];
  let membersUnavailable = false;
  let classCreationGuard = () => {};
  const company = companyRecord({ isOwner: false, administrativeAccess: { capabilities: [], draftSetup: false } });
  let appointment: OwnCompanyAppointment = {
    ...CURRENT_APPOINTMENT,
    company: company.uuid,
    companyName: company.name,
    uuid: 'prepare-only',
    capabilities: ['prepare'],
  };
  const token = {
    uuid: 'mirror-class',
    company: company.uuid,
    companyUuid: company.uuid,
    companyName: company.name,
    name: 'Ordinary shares',
    symbol: 'ORD',
    tokenType: 'ordinary',
    updatedAt: '2026-10-14T00:00:00Z',
    canEditDetails: false,
    editBlockedReason: null as string | null,
    canDelete: false,
    deletionBlockedReason: null as string | null,
  };
  const dataPage = (results: unknown[]) => ({ data: { results, count: results.length, next: null, previous: null } });
  const holders = (): TokenHoldersResponse => ({
    token: { ...token },
    initialized: opened,
    issuedSupply: opened ? (proposal?.members.length ? '600' : '0') : null,
    totalHolders: opened && proposal?.members.length ? 1 : 0,
    holders:
      opened && proposal?.members.length
        ? [
            {
              member: proposal!.members[0].member,
              name: 'Example Shareholder',
              balance: '600',
              percentage: 100,
              holderType: 'member',
              enteredOn: '2020-01-01',
              identitySource: 'particulars',
              shareClass: token.uuid,
              source: 'register',
            },
          ]
        : [],
    formerMembers: [],
    formerMembersAsAt: null,
  });
  const ownershipRead = () => {
    const current = holders();
    return {
      data: {
        company: company.uuid,
        companyName: company.name,
        asAt: '2026-10-26T00:00:00Z',
        complete: current.initialized,
        issuedSupply: current.issuedSupply,
        totalHolders: current.initialized ? current.totalHolders : null,
        classes: [
          {
            uuid: token.uuid,
            name: token.name,
            symbol: token.symbol,
            tokenType: token.tokenType,
            initialized: current.initialized,
            issuedSupply: current.issuedSupply,
            totalHolders: current.initialized ? current.totalHolders : null,
            sequence: current.initialized ? 1 : null,
            recordedAt: current.initialized ? '2026-10-26T00:00:00Z' : null,
          },
        ],
      },
    };
  };
  api.get.mockImplementation(async (url: string) => {
    if (url === '/api/user-preferences/') return { data: companyPreferences() };
    if (url === COMPANY_ENDPOINTS.BASE) return dataPage([company]);
    if (url === COMPANY_ENDPOINTS.DETAIL(company.uuid)) return { data: company };
    if (url === APPOINTMENTS) return dataPage([appointment]);
    if (url === REGISTER || url === COMPANY_TOKEN_ENDPOINTS.BASE) return dataPage(visibleClass ? [token] : []);
    if (url === COMPANY_TOKEN_ENDPOINTS.DETAIL(token.uuid))
      return {
        data: {
          ...token,
          canEditDetails:
            !opened && (!proposal || proposal.status === 'rejected') && appointment.capabilities.includes('prepare'),
        },
      };
    if (url === COMPANY_TOKEN_ENDPOINTS.HOLDERS(token.uuid)) return { data: holders() };
    if (url === COMPANY_TOKEN_ENDPOINTS.OWNERSHIP) return ownershipRead();
    if (url === COMPANY_TOKEN_ENDPOINTS.OWNERSHIP_HOLDERS(token.uuid)) {
      const current = holders();
      return {
        data: {
          count: current.totalHolders,
          next: null,
          previous: null,
          token: token.uuid,
          sequence: 1,
          issuedSupply: current.issuedSupply,
          asAt: '2026-10-26T00:00:00Z',
          results: current.holders.map(({ member, name, balance }) => ({
            member,
            name,
            balance,
            percentage: '100.00',
          })),
        },
      };
    }
    if (
      url === COMPANY_TOKEN_ENDPOINTS.REGISTER_PEOPLE ||
      url === COMPANY_TOKEN_ENDPOINTS.REGISTER_MEMBERS(token.uuid)
    ) {
      if (membersUnavailable) throw new Error('Member choices unavailable');
      return { data: { company: company.uuid, members: companyMembers, awardRecipients: [] } };
    }
    if (url === IMPORTS) return dataPage(proposal ? [proposal, ...retiredImports] : retiredImports);
    if (url === PARTICULARS) return dataPage(historyParticulars);
    if (url === COMPANY_TOKEN_ENDPOINTS.REGISTER_ENTRIES(token.uuid)) return dataPage(historyEntries);
    return dataPage([]);
  });
  api.post.mockImplementation(async (url: string, body: RegisterImportPreparation | RegisterDecideRequest, config) => {
    if (url === COMPANY_TOKEN_ENDPOINTS.REGISTER_EVIDENCE) {
      const form = body as unknown as FormData;
      const file = form.get('file') as File;
      const key = String(form.get('idempotency_key'));
      const saved = uploaded.get(key) ?? { uuid: crypto.randomUUID(), name: file.name, fileSize: file.size };
      uploaded.set(key, saved);
      return {
        data: {
          uuid: saved.uuid,
          company: company.uuid,
          appointment: String(form.get('appointment')),
          idempotencyKey: key,
          kind: 'supporting',
          fileSize: saved.fileSize,
          mimeType: file.type,
          originalFilename: file.name,
          providedBy: 'company',
          sha256: 'a'.repeat(64),
          createdAt: '2026-10-21T00:00:00Z',
        },
      };
    }
    if (url === COMPANY_TOKEN_ENDPOINTS.BASE) {
      classCreationGuard = config.ledovaSubmissionGuard;
      classCreationGuard();
      createdClass = true;
      throw new Error('Interrupted class creation response');
    }
    if (url === IMPORTS) {
      const request = body as RegisterImportPreparation;
      expect(request.appointment).toBe(appointment.uuid);
      if (proposal?.status === 'rejected') {
        retiredImports.push(proposal);
        proposal = undefined;
      }
      proposal ??= {
        uuid: request.operationId,
        company: company.uuid,
        token: token.uuid,
        asAt: request.asAt,
        registerEvidence: null,
        sourceDocument: null,
        asicEvidence: null,
        asicDocument: null,
        asicIssuedTotal: null,
        asicMemberCount: null,
        asicSnapshot: {},
        asicFingerprint: '',
        evidenceSnapshot: {},
        evidenceFingerprint: '',
        providedBy: 'company',
        authority: 'company_records',
        approvingDirector: '',
        authorityReference: request.sourceReference,
        sourceReference: request.sourceReference,
        sourceConfirmed: true,
        correctionOf: null,
        correctionAllowed: false,
        reason: request.reason,
        members: request.members.map((member) => ({
          ...member,
          amountPaid: null,
          ...(member.documents
            ? {
                documents: member.documents.map((document) => {
                  const file = [...uploaded.values()].find((value) => value.uuid === document.evidence)!;
                  return {
                    ...document,
                    snapshot: {
                      providedBy: 'company',
                      evidence: file.uuid,
                      company: company.uuid,
                      documentType: 'supporting',
                      name: file.name,
                      fileSize: file.fileSize,
                      mimeType: 'application/pdf',
                      sha256: 'a'.repeat(64),
                    },
                  };
                }),
              }
            : {}),
        })),
        formerMembers: [],
        preparingAppointment: request.appointment,
        preparedByName: 'Example Director',
        submittedBy: 1,
        createdAt: '2026-10-14T00:00:00Z',
        stage: 'submitted',
        status: 'submitted',
        decisions: [],
        rejectionReason: '',
        reviewedAt: null,
        reviewedBy: null,
        registerSequence: null,
      };
      if (firstPreparation) {
        firstPreparation = false;
        throw new Error('Interrupted preparation response');
      }
      return { data: proposal };
    }
    const request = body as RegisterDecideRequest;
    expect(request.appointment).toBe(appointment.uuid);
    expect(appointment.capabilities).toContain(request.kind === 'reject' ? 'approve' : request.kind);
    if (url.endsWith('/decision-preview/')) {
      if (request.kind === 'apply' && interruptNextApply)
        await new Promise<void>((resolve) => {
          releaseApplyPreview = resolve;
        });
      if (failNextPreview) {
        failNextPreview = false;
        throw new Error('Interrupted preview response');
      }
      return {
        data: {
          canDecide: true,
          unmetRequirements: [],
          previewDigest: 'a'.repeat(64),
          comparison: [],
          opensRegister: !opened,
          registerSequence: 0,
          importedTotal: '600',
          importedMemberCount: 1,
          statedTotal: null,
          statedMemberCount: null,
          sourceReference: proposal!.sourceReference,
          correctionOf: null,
          correctionAllowed: false,
        },
      };
    }
    if (url.endsWith('/decide/')) {
      if (proposal!.decisions.some((decision) => decision.idempotencyKey === request.idempotencyKey))
        return { data: proposal };
      proposal = {
        ...proposal!,
        stage: request.kind === 'approve' ? 'approved' : request.kind === 'reject' ? 'rejected' : 'applied',
        status: request.kind === 'approve' ? 'submitted' : request.kind === 'reject' ? 'rejected' : 'applied',
        rejectionReason: request.kind === 'reject' ? (request.reason ?? '') : '',
        reviewedAt: request.kind === 'approve' ? null : '2026-10-14T00:00:00Z',
        decisions: [
          ...proposal!.decisions,
          {
            uuid: crypto.randomUUID(),
            appointment: request.appointment,
            idempotencyKey: request.idempotencyKey,
            kind: request.kind,
            digest: request.previewDigest,
            reason: request.reason ?? '',
            decidedAt: '2026-10-14T00:00:00Z',
            decidedBy: 1,
            decidedByName: 'Example Director',
          },
        ],
      };
      if (request.kind === 'apply') {
        opened = true;
        if (interruptNextApply) {
          interruptNextApply = false;
          await new Promise<void>((resolve) => {
            releaseInterruptedApply = resolve;
          });
          throw new Error('Interrupted confirmation response');
        }
      }
      return { data: proposal };
    }
    throw new Error(`Unexpected write ${url}`);
  });
  const showJourney = (path = '/') => {
    prepareCompanyClient(client);
    render(
      <QueryClientProvider client={client}>
        <ApiClientProvider client={apiClient}>
          <TestRouter initialEntries={[path]}>
            <LedgerLocation />
            <Link
              to={`${DESTINATIONS.companyRegisterImport.path.replace(':uuid', token.uuid)}?record=${proposal?.uuid ?? ''}`}
            >
              Open saved ledger
            </Link>
            <Routes>
              <Route path={DESTINATIONS.companyRegister.path} element={<CompanyRegisterPage />} />
              <Route path="/" element={<CompanyRegisterPage />} />
              <Route
                path="/company/dashboard"
                element={
                  <LedgerNavigationProvider>
                    <CompanyContextProvider>
                      <CompanyDashboardPage />
                    </CompanyContextProvider>
                  </LedgerNavigationProvider>
                }
              />
              <Route path={DESTINATIONS.companyRegisterSetup.path} element={<ShareClassPage />} />
              <Route path={DESTINATIONS.companyRegisterImport.path} element={<ShareClassPage />} />
              <Route path={DESTINATIONS.companyClass.path} element={<ShareClassPage />} />
            </Routes>
          </TestRouter>
        </ApiClientProvider>
      </QueryClientProvider>,
    );
  };
  const reopen = (capability: 'approve' | 'apply', path: string) => {
    cleanupAndClear(client);
    appointment = { ...appointment, uuid: `${capability}-only`, capabilities: [capability] };
    showJourney(path);
  };

  const importPath = DESTINATIONS.companyRegisterImport.path.replace(':uuid', token.uuid);
  const classPath = DESTINATIONS.companyClass.path.replace(':uuid', token.uuid);
  const enterHolding = () => {
    if (!screen.queryByRole('group', { name: 'Allocation 1' }))
      fireEvent.click(screen.getByRole('button', { name: 'Add allocation (shareholder 1)' }));
    act(() => {
      for (const [label, value] of [
        ['Date first added to register', '2020-01-01'],
        ['Current shares held', '600'],
        ['Date', '2015-01-01'],
        ['Shares', '600'],
        ['Amount paid', '600'],
        ['Amount unpaid', '0'],
      ])
        fireEvent.change(screen.getByLabelText(label), { target: { value } });
    });
  };
  const awardOnly = {
    member: 'award-only-recipient',
    name: 'Award Recipient',
    residentialAddress: '2 Example Road, Sydney NSW 2000',
  };
  const trustedRecipient = {
    ...awardOnly,
    currentShares: '0',
    enteredOn: null,
    lastCeasedOn: null,
    particularsRetained: true,
    onRegister: false,
    hasAwards: true,
  };
  const removedClasses = new Set<string>();
  let refuseBulk = false;
  let lifecycle = {
    ...token,
    name: 'Unopened ordinary shares',
    tokenTypeDisplay: 'Ordinary shares',
    canEditDetails: true,
    canDelete: true,
  };
  let decisionAppointment = appointment;
  let resumedDraft = {} as RegisterImport;
  let rejected = {} as RegisterImport;
  let bulkDialog: ReturnType<typeof within>;

  it('sets up a share class with opening shareholders and documents, recovering saved records and an uncertain confirmation', async () => {
    showJourney();
    fireEvent.click(await screen.findByRole('link', { name: 'Add (share class)' }));
    expect(await screen.findByRole('heading', { name: 'Ledger setup' })).toBeTruthy();
    expect(screen.queryByLabelText('Reason')).toBeNull();
    expect(screen.queryByLabelText('Record source')).toBeNull();
    const recordDate = (screen.getByLabelText('Record date') as HTMLInputElement).value;
    const displayedRecordDate = formatShortDate(recordDate);
    expect(api.get.mock.calls.map(([url]) => url)).not.toContain(COMPANY_ENDPOINTS.BASE);
    expect(api.get.mock.calls.map(([url]) => url)).not.toContain(COMPANY_ENDPOINTS.DETAIL(company.uuid));
    expect(screen.getByLabelText('Record date')).toBeTruthy();
    expect(screen.queryByRole('link', { name: /Back to dashboard/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(
      screen.getByRole('list', { name: 'Ledger setup steps' }).querySelector('[aria-current="step"]')?.textContent,
    ).toContain('Class rights');
    expect(screen.queryByRole('button', { name: 'Add (shareholder)' })).toBeNull();
    expect(api.post).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByText('No shareholders added yet.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Add (shareholder)' }));
    expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull();
    await choose('Company shareholder', 'Morgan Example');
    expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('Morgan Example');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel (shareholder edit)' }));
    expect(screen.getByText('No shareholders added yet.')).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Add (shareholder)' }));
    await choose('Company shareholder', 'New person');
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Example Shareholder' } });
    fireEvent.change(screen.getByLabelText('Residential address'), {
      target: { value: '1 Example Street, Sydney NSW 2000' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Use record date' }));
    expect((screen.getByLabelText('Date first added to register') as HTMLInputElement).value).toBe(recordDate);
    fireEvent.change(screen.getByLabelText('Current shares held'), { target: { value: '1.2' } });
    expect(screen.getByText('Enter a positive whole number of shares.')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Date first added to register'), { target: { value: '2020-01-01' } });
    fireEvent.change(screen.getByLabelText('Current shares held'), { target: { value: '600' } });
    expect(screen.getByRole('heading', { name: 'Allocation history' })).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Allocation 1' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Add (shareholder)' }));
    expect(screen.queryByLabelText('Name')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Edit (shareholder 1)' }));
    expect(screen.queryByRole('group', { name: 'Allocation 1' })).toBeNull();
    const allotmentFields = (number: number) => within(screen.getByRole('group', { name: `Allocation ${number}` }));
    const addAllotment = () => fireEvent.click(screen.getByRole('button', { name: 'Add allocation (shareholder 1)' }));
    addAllotment();
    fireEvent.change(allotmentFields(1).getByLabelText('Date'), { target: { value: '2015-01-01' } });
    fireEvent.change(allotmentFields(1).getByLabelText('Shares'), { target: { value: '400' } });
    fireEvent.change(allotmentFields(1).getByLabelText('Amount paid'), { target: { value: '' } });
    fireEvent.blur(allotmentFields(1).getByLabelText('Amount paid'));
    expect((allotmentFields(1).getByLabelText('Amount paid') as HTMLInputElement).value).toBe('0.00');
    fireEvent.change(allotmentFields(1).getByLabelText('Amount paid'), { target: { value: '' } });
    fireEvent.change(allotmentFields(1).getByLabelText('Amount unpaid'), { target: { value: '' } });
    addAllotment();
    expect(allotmentFields(1).queryByRole('textbox', { name: 'Shares' })).toBeNull();
    expect(allotmentFields(1).getByText(/400 shares/)).toBeTruthy();
    expect(allotmentFields(1).getByText('Paid 0.00 · Unpaid 0.00')).toBeTruthy();
    fireEvent.change(allotmentFields(2).getByLabelText('Date'), { target: { value: '2016-01-01' } });
    fireEvent.change(allotmentFields(2).getByLabelText('Shares'), { target: { value: '201' } });
    fireEvent.change(allotmentFields(2).getByLabelText('Amount paid'), { target: { value: '200' } });
    fireEvent.change(allotmentFields(2).getByLabelText('Amount unpaid'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add document' }));
    fireEvent.change(within(screen.getByRole('group', { name: 'Document 1' })).getByLabelText('Category'), {
      target: { value: 'share_certificate' },
    });
    fireEvent.change(within(screen.getByRole('group', { name: 'Document 1' })).getByLabelText('File'), {
      target: { files: [attachment] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add document' }));
    const category = within(screen.getByRole('group', { name: 'Document 2' })).getByLabelText('Category');
    expect(document.activeElement).toBe(category);
    fireEvent.change(category, {
      target: { value: 'shareholder_agreement' },
    });
    fireEvent.change(within(screen.getByRole('group', { name: 'Document 2' })).getByLabelText('File'), {
      target: { files: [agreement] },
    });
    fireEvent.submit(screen.getByRole('button', { name: 'Save (shareholder)' }).closest('form')!);
    expect(api.post).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Save (shareholder)' }));
    expect(screen.getByText('Example Shareholder')).toBeTruthy();
    expect(screen.queryByLabelText('Name')).toBeNull();
    expect(api.post).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Edit (shareholder 1)' }));
    expect(screen.getByText('share-certificate.pdf')).toBeTruthy();
    expect(screen.getByText('shareholder-agreement.pdf')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Remove (document 1)' }));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Discarded edit' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel (shareholder edit)' }));
    expect(screen.getByText('Example Shareholder')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    const recover = await screen.findByRole('button', { name: 'Recover saved records' });
    expect(createdClass).toBe(true);
    expect(screen.queryByRole('button', { name: 'Back (share class)' })).toBeNull();
    appointment = { ...appointment, status: 'revoked', isEffective: false, revokedAt: '2026-10-14T00:00:00Z' };
    await act(async () => client.invalidateQueries({ queryKey: ['company-appointments'] }));
    expect(() => classCreationGuard()).toThrow(/company or authority changed/);
    expect(api.post.mock.calls.filter(([url]) => url === COMPANY_TOKEN_ENDPOINTS.BASE)).toHaveLength(1);
    appointment = { ...appointment, status: 'active', isEffective: true, revokedAt: null };
    await act(async () => client.invalidateQueries({ queryKey: ['company-appointments'] }));
    fireEvent.click(recover);
    await screen.findByText(/original class creation result is still uncertain/);
    expect(api.post.mock.calls.filter(([url]) => url === COMPANY_TOKEN_ENDPOINTS.BASE)).toHaveLength(1);
    visibleClass = true;
    fireEvent.click(screen.getByRole('button', { name: 'Recover saved records' }));
    await waitFor(() => expect(api.post.mock.calls.filter(([url]) => url === IMPORTS)).toHaveLength(1));
    expect(api.post.mock.calls.filter(([url]) => url === COMPANY_TOKEN_ENDPOINTS.REGISTER_EVIDENCE)).toHaveLength(2);
    expect(proposal!.members[0].documents?.map(({ category }) => category)).toEqual([
      'share_certificate',
      'shareholder_agreement',
    ]);
    expect(proposal!.members[0].documents?.map(({ snapshot }) => snapshot?.name)).toEqual([
      'share-certificate.pdf',
      'shareholder-agreement.pdf',
    ]);
    await waitFor(() =>
      expect((screen.getByRole('button', { name: 'Recover saved records' }) as HTMLButtonElement).disabled).toBe(false),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Recover saved records' }));
    const savedReview = await screen.findByRole('region', { name: 'Review ledger' });
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(screen.getByRole('region', { name: 'Review ledger' })).toBe(savedReview);
    appointment = { ...appointment, status: 'revoked', isEffective: false, revokedAt: '2026-10-14T00:00:00Z' };
    await act(async () => client.invalidateQueries({ queryKey: ['company-appointments'] }));
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Review ledger' })).toBeNull());
    expect(screen.queryByText('1 Example Street, Sydney NSW 2000')).toBeNull();
    appointment = { ...appointment, status: 'active', isEffective: true, revokedAt: null };
    await act(async () => client.invalidateQueries({ queryKey: ['company-appointments'] }));
    expect(await screen.findByRole('region', { name: 'Review ledger' })).toBeTruthy();
    const workingGet = api.get.getMockImplementation()!;
    api.get.mockImplementation(async (url: string, ...rest: unknown[]) => {
      if (url === REGISTER) throw new Error('Classes read failed');
      return workingGet(url, ...rest);
    });
    await act(async () => client.invalidateQueries({ queryKey: ['register'] }));
    expect(await screen.findByText('The register or your appointments could not be loaded.')).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Review ledger' })).toBeNull();
    api.get.mockImplementation(workingGet);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('region', { name: 'Review ledger' })).toBeTruthy();
    await waitFor(() => expect(client.isFetching()).toBe(0));
    const shareholderList = await screen.findByRole('list', { name: 'Shareholders' });
    expect(within(shareholderList).getByText('Example Shareholder')).toBeTruthy();
    expect(within(shareholderList).getByText('1 Example Street, Sydney NSW 2000')).toBeTruthy();
    expect(within(shareholderList).getByText(/^100\.00% of class/)).toBeTruthy();
    const setupSteps = await screen.findByRole('list', { name: 'Ledger setup steps' });
    expect(within(setupSteps).getAllByRole('listitem')).toHaveLength(4);
    expect(within(setupSteps).getAllByRole('listitem')[3].getAttribute('aria-current')).toBe('step');
    expect(screen.queryByRole('button', { name: 'Continue to confirmation' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Back to review' })).toBeNull();
    const preparations = api.post.mock.calls.filter(([url]) => url === IMPORTS).map(([, body]) => body);
    expect(preparations).toHaveLength(2);
    expect(preparations[0]).toEqual(preparations[1]);
    expect(proposal!.sourceReference).toBe('Company-provided share records');
    expect(proposal!.members[0].enteredOn).toBe('2020-01-01');
    expect(proposal!.members[0].allotments?.[0]).toMatchObject({
      allottedOn: '2015-01-01',
      shares: '400',
      amountPaid: '0.00',
      amountUnpaid: '0.00',
      fullyPaid: true,
    });
    expect(proposal!.members[0].allotments?.[1].shares).toBe('201');
    expect(proposal!.members[0].allotments?.map((allotment) => allotment.beneficiallyHeld)).toEqual([null, null]);
    expect(proposal!.members[0].allotments?.[0].shareReference).toBeNull();
    expect(proposal!.members[0].allotments?.[0].certificateReference).toBeNull();
    expect((screen.getByRole('button', { name: 'Record review' }) as HTMLButtonElement).disabled).toBe(true);
    expect(editStep().disabled).toBe(true);
    const holdersBeforeResume = api.get.mock.calls.filter(
      ([url]) => url === COMPANY_TOKEN_ENDPOINTS.HOLDERS(token.uuid),
    ).length;
    reopen('apply', importPath);
    expect(await screen.findByText('Example Shareholder')).toBeTruthy();
    expect(api.get.mock.calls.filter(([url]) => url === COMPANY_TOKEN_ENDPOINTS.HOLDERS(token.uuid))).toHaveLength(
      holdersBeforeResume + 1,
    );
    expect((screen.getByRole('button', { name: 'Confirm' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/review access must review them/)).toBeTruthy();
    expect(JSON.parse(screen.getByLabelText('Ledger location').textContent!).search).toBe(`?company=${company.uuid}`);
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByRole('heading', { name: 'Share classes' })).toBeTruthy();
    expect(proposal!.status).toBe('submitted');
    reopen('approve', `${importPath}?record=${proposal!.uuid}`);
    expect(await screen.findByText('Example Shareholder')).toBeTruthy();
    expect(editStep().disabled).toBe(true);
    expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull();
    const review = await screen.findByRole('button', { name: 'Record review' });
    await waitFor(() => expect((review as HTMLButtonElement).disabled).toBe(false));
    const previewGuard = api.post.mock.calls.find(([url]) => url.endsWith('/decision-preview/'))![2]
      .ledovaSubmissionGuard;
    expect(screen.getAllByText(displayedRecordDate).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Allotments (Example Shareholder)' }));
    expect(await screen.findByRole('dialog', { name: 'Example Shareholder' })).toBeTruthy();
    visibleClass = false;
    await act(async () => {
      await client.invalidateQueries({ predicate: (query) => query.queryKey.at(-1) === 'classes' });
    });
    expect(await screen.findByText(/Refresh current company access before showing these records/)).toBeTruthy();
    expect(screen.queryAllByText(displayedRecordDate)).toHaveLength(0);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryAllByText('1 Example Street, Sydney NSW 2000')).toHaveLength(0);
    expect(screen.queryByRole('button', { name: 'Record review' })).toBeNull();
    expect(() => previewGuard()).toThrow(/company, authority or source records changed/);
    expect(api.post.mock.calls.filter(([url]) => url.endsWith('/decide/'))).toHaveLength(0);
    visibleClass = true;
    await act(async () => {
      await client.invalidateQueries({ predicate: (query) => query.queryKey.at(-1) === 'classes' });
    });
    expect(await screen.findByRole('button', { name: 'Record review' })).toBeTruthy();
    expect(screen.getAllByText(displayedRecordDate).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Allotments (Example Shareholder)' }));
    expect(await screen.findByRole('dialog', { name: 'Example Shareholder' })).toBeTruthy();
    appointment = { ...appointment, status: 'revoked', isEffective: false, revokedAt: '2026-10-14T00:00:00Z' };
    await act(async () => {
      await client.invalidateQueries({ queryKey: ['company-appointments'] });
    });
    expect(await screen.findByText(/Refresh current company access before showing these records/)).toBeTruthy();
    expect(screen.queryAllByText(displayedRecordDate)).toHaveLength(0);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryAllByText('1 Example Street, Sydney NSW 2000')).toHaveLength(0);
    expect(screen.queryByRole('button', { name: 'Record review' })).toBeNull();
    expect(() => previewGuard()).toThrow(/company, authority or source records changed/);
    expect(api.post.mock.calls.filter(([url]) => url.endsWith('/decide/'))).toHaveLength(0);
    appointment = { ...appointment, status: 'active', isEffective: true, revokedAt: null };
    await act(async () => {
      await client.invalidateQueries({ queryKey: ['company-appointments'] });
    });
    const restoredReview = await screen.findByRole('button', { name: 'Record review' });
    await waitFor(() => expect((restoredReview as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(restoredReview);
    expect(await screen.findByText(/These records are reviewed/)).toBeTruthy();
    expect(opened).toBe(false);
    expect(proposal!.decisions.map((decision) => decision.kind)).toEqual(['approve']);
    reopen('apply', importPath);
    expect(await screen.findByText('Example Shareholder')).toBeTruthy();
    expect(editStep().disabled).toBe(true);
    const confirm = await screen.findByRole('button', { name: 'Confirm' });
    await waitFor(() => expect((confirm as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(confirm);
    const summary = await screen.findByRole('region', { name: 'Company ownership summary' });
    expect(within(summary).getByText('600')).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Explore Ordinary shares (ORD)',
        description: /100\.00%\s*of company issued shares/,
      }),
    );
    expect(
      within(await screen.findByRole('list', { name: 'Ordinary shares shareholders' })).getByText(
        'Example Shareholder',
      ),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Back to overview' }));
    expect(await screen.findByRole('button', { name: 'Explore Ordinary shares (ORD)' })).toBeTruthy();
    expect(proposal!.status).toBe('applied');
    expect(proposal!.decisions.map((decision) => decision.kind)).toEqual(['approve', 'apply']);
    expect(proposal!.decisions.map((decision) => decision.appointment)).toEqual(['approve-only', 'apply-only']);
    expect(api.post.mock.calls.filter(([url]) => url === IMPORTS)).toHaveLength(2);
    expect(api.post.mock.calls.filter(([url]) => url === COMPANY_TOKEN_ENDPOINTS.BASE)).toHaveLength(1);
    proposal = {
      ...proposal!,
      members: proposal!.members.map((member) => ({
        ...member,
        allotments: member.allotments?.map((allotment, index) => ({
          ...allotment,
          beneficiallyHeld: index === 0,
          shareReference: index === 0 ? '1–400' : null,
          certificateReference: index === 0 ? 'CERT-001' : null,
        })),
      })),
    };
    historyEntries = [
      {
        uuid: 'transfer-entry',
        sequence: 3,
        kind: 'transfer',
        effectiveOn: '2026-10-21',
        companyEventOn: '2026-10-20',
        recordedAt: '2026-10-21T12:00:00Z',
        changes: [
          { member: proposal!.members[0].member, name: 'Example Shareholder', shares: '-100' },
          { member: 'taylor-demo', name: 'Taylor Demo', shares: '100' },
        ],
        corrects: null,
        correctedBy: null,
        deletable: true,
      },
    ];
    appointment = { ...appointment, capabilities: ['prepare', 'approve', 'apply'] };
    historyParticulars = [
      {
        uuid: 'particulars-edit',
        company: company.uuid,
        member: proposal!.members[0].member,
        name: 'Example Shareholder',
        residentialAddress: '3 Example Street, Sydney NSW 2000',
        asAt: '2026-10-23',
        reason: '',
        previousParticulars: {
          name: 'Example Shareholder',
          residentialAddress: '1 Example Street, Sydney NSW 2000',
          asAt: '2026-10-21',
        },
        preparingAppointment: appointment.uuid,
        preparedByName: 'Example Director',
        providedBy: 'company',
        status: 'applied',
        stage: 'applied',
        evidenceFingerprint: '',
        evidenceSnapshot: {},
        supportingEvidence: null,
        rejectionReason: '',
        reviewedAt: '2026-10-23T02:00:00Z',
        reviewedBy: 1,
        submittedBy: 1,
        createdAt: '2026-10-23T02:00:00Z',
      },
      {
        uuid: 'retained-particulars-change',
        company: company.uuid,
        member: proposal!.members[0].member,
        name: 'Example Shareholder',
        residentialAddress: '2 Example Street, Sydney NSW 2000',
        asAt: '2026-10-22',
        reason: 'Address update requested by the member',
        previousParticulars: null,
        preparingAppointment: appointment.uuid,
        preparedByName: 'Example Director',
        providedBy: 'company',
        status: 'submitted',
        stage: 'submitted',
        evidenceFingerprint: 'd'.repeat(64),
        evidenceSnapshot: {},
        supportingEvidence: 'retained-supporting-document',
        rejectionReason: '',
        reviewedAt: null,
        reviewedBy: null,
        submittedBy: 1,
        createdAt: '2026-10-22T02:00:00Z',
      },
    ];
    decisionAppointment = appointment;
    appointment = { ...appointment, capabilities: ['read_register'] };
  });

  it('shows the recorded opening and a later transfer under Corrections without certificate or instruction actions', async () => {
    cleanupAndClear(client);
    show(
      'company',
      <>
        <CompanyRegisterPage />
        <LedgerLocation />
        <Link to="/#corrections">Open Corrections</Link>
      </>,
      'Ledger',
      { entry: '/?audit=1#history', path: '*' },
    );
    expect(await screen.findByRole('heading', { name: 'Changes' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1, name: 'Corrections' })).toBeTruthy();
    expect(JSON.parse(screen.getByLabelText('Ledger location').textContent!)).toMatchObject({
      hash: '#corrections',
      search: '?audit=1',
    });
    const transferEntry = (
      await within(await screen.findByRole('list', { name: 'Ledger changes' })).findByText('Ledger date', {
        exact: false,
      })
    ).closest('li')!;
    expect(within(transferEntry).getByText('Transfer')).toBeTruthy();
    expect(within(transferEntry).getByText('Example Shareholder: -100')).toBeTruthy();
    expect(within(transferEntry).getByText('Taylor Demo: +100')).toBeTruthy();
    expect(within(transferEntry).getByText(formatShortDate('2026-10-20'))).toBeTruthy();
    expect(within(transferEntry).getByText('Ledger date', { exact: false }).textContent).toBe(
      `Ledger date ${formatShortDate('2026-10-21')}`,
    );
    expect(screen.queryByRole('button', { name: /Prepare \(certificate for/ })).toBeNull();
    expect(screen.queryByRole('link', { name: /^Correct \(/ })).toBeNull();
    expect(screen.queryByRole('textbox', { name: 'Instruction reference' })).toBeNull();
    expect(screen.queryByRole('button', { name: /Approve|Apply|Acknowledge/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Approve|Apply|Reject/ })).toBeNull();
    expect(screen.getByRole('button', { name: /^Download \(supporting document/, hidden: true })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Approve|Apply|Reject/ })).toBeNull();
    appointment = decisionAppointment;
    await act(async () => {
      await client.invalidateQueries({ queryKey: ['company-appointments'] });
    });
    fireEvent.click(screen.getByRole('link', { name: 'Open Corrections' }));
    const edited = (await screen.findByText('Changed by')).closest('li')!;
    expect(within(edited).getByText(`Address changed · ${formatShortDate('2026-10-23')}`)).toBeTruthy();
    expect(within(edited).getByText(REGISTER_PARTICULARS_COPY.BEFORE)).toBeTruthy();
    expect(within(edited).getByText('1 Example Street, Sydney NSW 2000')).toBeTruthy();
    expect(within(edited).getByText('3 Example Street, Sydney NSW 2000')).toBeTruthy();
    expect(within(edited).queryByRole('button', { name: /^Download/, hidden: true })).toBeNull();
    const retainedSummary = screen.getByRole('button', {
      name: 'Example Shareholder. Show details and documents',
      description: `Particulars recorded · ${formatShortDate('2026-10-22')}`,
    });
    const retained = retainedSummary.closest('li')!;
    expect(
      within(retained)
        .getAllByText(REGISTER_PARTICULARS_COPY.STAGES.submitted)
        .filter((node) => !node.closest('[hidden]')),
    ).toHaveLength(1);
    expect(within(retained).getByText('2 Example Street, Sydney NSW 2000')).toBeTruthy();
    fireEvent.click(retainedSummary);
    expect(within(retained).getByRole('button', { name: /^Download \(supporting document/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^(Approve|Apply|Reject) \(change for/ })).toBeNull();
    const correctionEntry = (
      await within(await screen.findByRole('list', { name: 'Ledger changes' })).findByText('Ledger date', {
        exact: false,
      })
    ).closest('li')!;
    api.delete.mockResolvedValueOnce({ status: 204 });
    fireEvent.click(
      within(correctionEntry).getByRole('button', {
        name: `Delete (transfer of ${formatDate('2026-10-20')}, Example Shareholder and 1 more)`,
      }),
    );
    fireEvent.click(
      within(await screen.findByRole('dialog', { name: 'Delete this transfer?' })).getByRole('button', {
        name: 'Delete',
      }),
    );
    expect(
      await screen.findByText(
        `Transfer of ${formatDate('2026-10-20')} for Example Shareholder and Taylor Demo deleted.`,
      ),
    ).toBeTruthy();
    expect(api.delete).toHaveBeenCalledWith(
      `${COMPANY_TOKEN_ENDPOINTS.REGISTER_ENTRIES(token.uuid)}transfer-entry/`,
      expect.anything(),
    );
    api.delete.mockClear();
    expect(screen.queryByRole('button', { name: /Prepare \(certificate for/ })).toBeNull();
    expect(screen.queryByRole('textbox', { name: 'Instruction reference' })).toBeNull();
    expect(proposal!.status).toBe('applied');
    expect(proposal!.decisions.map((decision) => decision.kind)).toEqual(['approve', 'apply']);
  });

  it('shows a read-only appointment the class summary without setup steps', async () => {
    cleanupAndClear(client);
    api.post.mockClear();
    opened = false;
    proposal = { ...proposal!, status: 'submitted', stage: 'submitted', decisions: [] };
    expect(proposal.members[0].identityChoice).toBe('new');
    companyMembers = [
      {
        member: 'another-company-person',
        name: 'Another Company Person',
        residentialAddress: '2 Company Road, Sydney NSW 2000',
        currentShares: '0',
        enteredOn: null,
        lastCeasedOn: null,
        particularsRetained: true,
      },
    ];
    appointment = { ...appointment, uuid: 'combined-confirmer', capabilities: ['prepare', 'approve', 'apply'] };
    resumedDraft = proposal!;
    appointment = { ...appointment, capabilities: ['read_register'] };
    showJourney(classPath);
    expect(await screen.findByRole('heading', { name: 'Summary' })).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Ledger setup steps' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Class rights' })).toBeTruthy();
  });

  it('replaces a resumed draft with a new one that keeps its shareholders and retires the old one', async () => {
    cleanupAndClear(client);
    appointment = { ...appointment, capabilities: ['prepare', 'approve', 'apply'] };
    showJourney(`${classPath}?record=${resumedDraft.uuid}`);
    expect(await screen.findByRole('list', { name: 'Shareholders' })).toBeTruthy();
    fireEvent.click(editStep());
    expect(await screen.findByLabelText('Record date')).toBeTruthy();
    expect((screen.getByLabelText('Record date') as HTMLInputElement).value).toBe(resumedDraft.asAt);
    await waitFor(() => expect(proposal!.status).toBe('rejected'));
    expect(proposal!.decisions.map((decision) => decision.kind)).toEqual(['reject']);
    fireEvent.click(await screen.findByRole('button', { name: 'Edit (Class details)' }));
    expect((screen.getByLabelText('Record date') as HTMLInputElement).value).toBe(resumedDraft.asAt);
    expect(screen.getByLabelText('Record date').matches(':disabled')).toBe(true);
    const classDraft = within(screen.getByRole('form', { name: 'Edit class details' }));
    fireEvent.change(classDraft.getByLabelText('Class name'), { target: { value: 'Unsubmitted metadata edit' } });
    fireEvent.click(classDraft.getByRole('button', { name: 'Cancel' }));
    expect(((await screen.findByLabelText('Record date')) as HTMLInputElement).value).toBe(resumedDraft.asAt);
    expect(screen.getByLabelText('Record date').matches(':disabled')).toBe(false);
    expect(api.patch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: '3. Shareholders' }));
    expect(screen.getByText('Example Shareholder')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Edit (shareholder 1)' }));
    expect((screen.getByRole('combobox', { name: 'Company shareholder' }) as HTMLInputElement).value).toBe(
      'New person',
    );
    expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('Example Shareholder');
    expect((screen.getByLabelText('Current shares held') as HTMLInputElement).value).toBe('600');
    expect(screen.getByText('share-certificate.pdf')).toBeTruthy();
    expect(screen.getByText('shareholder-agreement.pdf')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Save (shareholder)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByRole('list', { name: 'Shareholders' })).toBeTruthy();
    expect(proposal!.uuid).not.toBe(resumedDraft.uuid);
    expect(proposal!.members).toEqual(resumedDraft.members);
    expect(retiredImports.find((record) => record.uuid === resumedDraft.uuid)?.status).toBe('rejected');
    expect(
      api.post.mock.calls.filter(([url, body]) => url.endsWith('/decide/') && body.kind === 'reject'),
    ).toHaveLength(1);
    expect(api.post.mock.calls.filter(([url]) => url === COMPANY_TOKEN_ENDPOINTS.BASE)).toHaveLength(0);
  });

  it('retries an interrupted decision preview and confirmation without a second decision', async () => {
    cleanupAndClear(client);
    api.post.mockClear();
    companyMembers = [];
    failNextPreview = true;
    interruptNextApply = true;
    showJourney(`${importPath}?record=${proposal!.uuid}`);
    expect(await screen.findByRole('list', { name: 'Shareholders' })).toBeTruthy();
    expect(await screen.findByText('Interrupted preview response')).toBeTruthy();
    expect(api.post.mock.calls.filter(([url]) => url.endsWith('/decision-preview/'))).toHaveLength(1);
    expect(api.post.mock.calls.filter(([url]) => url.endsWith('/decide/'))).toHaveLength(0);
    expect((screen.getByRole('button', { name: 'Confirm' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Load confirmation' }));
    const oneConfirm = await screen.findByRole('button', { name: 'Confirm' });
    await waitFor(() => expect((oneConfirm as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(oneConfirm);
    await waitFor(() => expect(releaseApplyPreview).toBeTypeOf('function'));
    expect(screen.getByRole('button', { name: 'Confirming…' }).matches(':disabled')).toBe(true);
    expect(screen.queryByRole('button', { name: 'Load confirmation' })).toBeNull();
    await act(async () => releaseApplyPreview!());
    await waitFor(() => expect(releaseInterruptedApply).toBeTypeOf('function'));
    expect(screen.getByRole('button', { name: 'Confirming…' }).matches(':disabled')).toBe(true);
    expect(screen.queryByText(/The confirmation result is uncertain/)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Recover confirmation' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Cancel' }).matches(':disabled')).toBe(true);
    await act(async () => releaseInterruptedApply!());
    await screen.findByRole('button', { name: 'Recover confirmation' });
    await waitFor(() =>
      expect((screen.getByRole('button', { name: 'Recover confirmation' }) as HTMLButtonElement).disabled).toBe(false),
    );
    expect(proposal!.decisions.map((decision) => decision.kind)).toEqual(['approve', 'apply']);
    expect(screen.queryByRole('button', { name: 'Confirm' })).toBeNull();
    expect(editStep().disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'Cancel' }).matches(':disabled')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Recover confirmation' }));
    expect(await screen.findByRole('region', { name: 'Company ownership summary' })).toBeTruthy();
    const applications = api.post.mock.calls
      .filter(([url, body]) => url.endsWith('/decide/') && body.kind === 'apply')
      .map(([, body]) => body);
    expect(applications).toHaveLength(2);
    expect(applications[0]).toEqual(applications[1]);
    expect(proposal!.decisions.map((decision) => decision.kind)).toEqual(['approve', 'apply']);
  });

  it("prepares a correction that renames a shareholder while keeping the opening's source and dates", async () => {
    cleanupAndClear(client);
    proposal = { ...proposal!, correctionAllowed: true };
    showJourney(classPath);
    expect(await screen.findByRole('heading', { name: 'Summary' })).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Ledger setup steps' })).toBeNull();
    fireEvent.click(screen.getByRole('link', { name: 'Open saved ledger' }));
    const recorded = await screen.findByRole('region', { name: 'Recorded ledger' });
    expect(within(recorded).getByText('Recorded')).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Ledger setup steps' })).toBeNull();
    expect(within(recorded).queryByText(/retires this saved draft/)).toBeNull();
    expect(within(recorded).queryByRole('button', { name: 'Confirm' })).toBeNull();
    const ownership = within(recorded).getByRole('button', { name: 'View ownership (company)' });
    fireEvent.click(ownership);
    expect(await screen.findByRole('region', { name: 'Company ownership summary' })).toBeTruthy();
    rejected = {
      ...proposal!,
      uuid: 'rejected-copy',
      sourceReference: 'Retained source label',
      preparingAppointment: 'original-preparer',
      status: 'rejected',
      stage: 'rejected',
      registerEvidence: 'original-register-copy',
      asicEvidence: 'original-asic-copy',
      asicIssuedTotal: '600',
      asicMemberCount: 1,
    };
    const showReplacement = (uuid: string, correction?: RegisterImport, fromShareholders?: string) => {
      cleanupAndClear(client);
      const preparationAppointment: OwnCompanyAppointment = {
        ...appointment,
        uuid,
        capabilities: ['prepare'],
      };
      render(
        <QueryClientProvider client={client}>
          <ApiClientProvider client={apiClient}>
            <TestRouter initialEntries={[{ pathname: '/', state: { fromShareholders } }]}>
              <ImportForm
                owner={{ userUuid: 'profile-one', ownerAccountUuid: 'account-one' }}
                guard={() => {}}
                company={company.uuid}
                register={holders()}
                companyMembers={
                  correction
                    ? correction.members.map((member) => ({
                        member: member.member,
                        name: member.name,
                        residentialAddress: member.residentialAddress,
                        currentShares: member.shares,
                        enteredOn: member.enteredOn,
                        lastCeasedOn: null,
                        particularsRetained: true,
                      }))
                    : []
                }
                appointment={preparationAppointment}
                steps={{ prepare: preparationAppointment }}
                saved={correction ? undefined : rejected}
                correction={correction}
                blocked={false}
                onConflict={() => {}}
                classContent={null}
                classReview={null}
              />
            </TestRouter>
          </ApiClientProvider>
        </QueryClientProvider>,
      );
    };
    showReplacement('another-preparer');
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.click(screen.getByRole('button', { name: 'Show company source copies' }));
    expect(screen.getByText(/Earlier source documents remain with their original record/)).toBeTruthy();
    expect(screen.queryByText(/will be reused/)).toBeNull();
    expect(screen.getByRole('group', { name: 'Earlier ASIC comparison' }).textContent).toContain('600 issued shares');
    expect(screen.queryByLabelText('Issued shares in the comparison source (optional)')).toBeNull();
    api.post.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByText(/Attach the optional ASIC extract/)).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Skip comparison (ASIC)' }));
    expect(screen.queryByRole('group', { name: 'Earlier ASIC comparison' })).toBeNull();
    api.post.mockImplementation(async (url: string, request: RegisterImportPreparation) => {
      expect(url).toBe(IMPORTS);
      expect(request.members[0].allotments?.map((allotment) => allotment.beneficiallyHeld)).toEqual([true, false]);
      expect(request.members[0].allotments?.[0].shareReference).toBe('1–400');
      expect(request.members[0].allotments?.[0].certificateReference).toBe('CERT-001');
      return {
        data: {
          ...rejected,
          uuid: request.operationId,
          preparingAppointment: request.appointment,
          status: 'submitted',
          stage: 'submitted',
          decisions: [],
          registerEvidence: null,
          asicEvidence: null,
          asicIssuedTotal: null,
          asicMemberCount: null,
          correctionOf: request.correctionOf ?? null,
          reason: request.reason,
          members: request.members.map((member) => ({ ...member, amountPaid: null })),
        },
      };
    });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledOnce());
    const replacement = api.post.mock.calls[0][1] as RegisterImportPreparation;
    expect(replacement.appointment).toBe('another-preparer');
    expect(replacement.sourceReference).toBe('Retained source label');
    expect(replacement.registerEvidence).toBeUndefined();
    expect(replacement.asicEvidence).toBeUndefined();
    expect(replacement.asicIssuedTotal).toBeUndefined();
    expect(replacement.asicMemberCount).toBeUndefined();
    expect(replacement.members[0].member).toBe(rejected.members[0].member);
    expect(rejected.registerEvidence).toBe('original-register-copy');
    expect(rejected.asicEvidence).toBe('original-asic-copy');
    api.post.mockClear();
    const opening: RegisterImport = { ...rejected, uuid: 'confirmed-opening', status: 'applied', stage: 'applied' };
    showReplacement('another-preparer', opening, company.uuid);
    expect(screen.getByRole('heading', { name: 'Add shareholder' })).toBeTruthy();
    expect(screen.getByLabelText('Current shares held')).toBeTruthy();
    expect(screen.queryByLabelText('Approving director')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel (shareholder edit)' }));
    expect(screen.getByText('1 shareholder in this draft')).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();
    showReplacement('another-preparer', opening);
    fireEvent.change(screen.getByLabelText('Reason for correction'), {
      target: { value: 'Correct the copied shareholder name' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit (shareholder 1)' }));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Renamed Shareholder' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save (shareholder)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledOnce());
    const correction = api.post.mock.calls[0][1] as RegisterImportPreparation;
    expect(correction.correctionOf).toBe(opening.uuid);
    expect(correction.members[0].member).toBe(opening.members[0].member);
    expect(correction.members[0].name).toBe('Renamed Shareholder');
    expect(correction.sourceReference).toBe(opening.sourceReference);
    expect(correction.asAt).toBe(opening.asAt);
    expect(correction.members[0].enteredOn).toBe(opening.members[0].enteredOn);
    expect(opening.members[0].name).toBe('Example Shareholder');
  });

  it('shows an approve-only appointment the class summary without setup steps', async () => {
    cleanupAndClear(client);
    api.post.mockClear();
    opened = false;
    proposal = undefined;
    appointment = { ...appointment, capabilities: ['prepare'] };
    api.get.mockImplementation(async (url: string) => {
      if (url === '/api/user-preferences/') return { data: companyPreferences() };
      if (url === COMPANY_ENDPOINTS.BASE) return dataPage([company]);
      if (url === COMPANY_ENDPOINTS.DETAIL(company.uuid)) return { data: company };
      if (url === APPOINTMENTS) return dataPage([appointment]);
      if (url === REGISTER || url === COMPANY_TOKEN_ENDPOINTS.BASE) return dataPage([token]);
      if (url === COMPANY_TOKEN_ENDPOINTS.OWNERSHIP) return ownershipRead();
      if (url === COMPANY_TOKEN_ENDPOINTS.DETAIL(token.uuid)) return { data: token };
      if (url === COMPANY_TOKEN_ENDPOINTS.HOLDERS(token.uuid)) return { data: holders() };
      if (
        url === COMPANY_TOKEN_ENDPOINTS.REGISTER_PEOPLE ||
        url === COMPANY_TOKEN_ENDPOINTS.REGISTER_MEMBERS(token.uuid)
      ) {
        if (membersUnavailable) throw new Error('Member choices unavailable');
        return { data: { company: company.uuid, members: companyMembers, awardRecipients: [] } };
      }
      if (url === IMPORTS) return dataPage(proposal ? [proposal] : []);
      return dataPage([]);
    });
    appointment = { ...appointment, capabilities: ['approve'] };
    showJourney(classPath);
    expect(await screen.findByRole('heading', { name: 'Summary' })).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Ledger setup steps' })).toBeNull();
  });

  it('starts a new class from the chosen class type with the entered name and code', async () => {
    cleanupAndClear(client);
    appointment = { ...appointment, capabilities: ['prepare'] };
    showJourney(DESTINATIONS.companyRegisterSetup.path);
    const shareClass = await screen.findByRole('group', { name: 'Start with' });
    const pick = (name: string) => fireEvent.click(within(shareClass).getByRole('radio', { name }));
    expect(
      within(shareClass)
        .getAllByRole('radio')
        .map((radio) => (radio as HTMLInputElement).value),
    ).toEqual(['preference', 'redeemable', 'custom']);
    expect(within(shareClass).getByRole('radio', { checked: true }).getAttribute('value')).toBe('preference');
    expect(screen.queryByRole('button', { name: 'Add (Class rights)' })).toBeNull();
    pick('Redeemable preference (REDP)');
    expect(within(shareClass).getByRole('radio', { name: 'Redeemable preference (REDP)', checked: true })).toBeTruthy();
    expect(screen.queryByLabelText('Class code')).toBeNull();
    expect(screen.queryByRole('group', { name: 'Class type' })).toBeNull();
    pick('Another class');
    expect(screen.getByRole('group', { name: 'Class type' })).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Class name'), { target: { value: 'Company A shares' } });
    fireEvent.change(screen.getByLabelText('Class code'), { target: { value: 'A' } });
    expect((screen.getByLabelText('Class name') as HTMLInputElement).value).toBe('Company A shares');
    expect((screen.getByLabelText('Class code') as HTMLInputElement).maxLength).toBe(5);
    expect(api.post).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('link', { name: `${token.name} · ${token.symbol}` }));
    await waitFor(() => expect(screen.queryByLabelText('Class code')).toBeNull());
    expect(await screen.findByLabelText('Record date')).toBeTruthy();
  });

  it('reopens a rejected copy for editing without sending anything', async () => {
    cleanupAndClear(client);
    proposal = rejected;
    opened = true;
    showJourney(importPath);
    expect(await screen.findByLabelText('Record date')).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('requires an explicit choice between an existing company shareholder and a new one', async () => {
    cleanupAndClear(client);
    opened = false;
    proposal = undefined;
    companyMembers = [
      {
        member: rejected.members[0].member,
        name: rejected.members[0].name,
        residentialAddress: rejected.members[0].residentialAddress,
        currentShares: '500',
        enteredOn: '1990-01-01',
        lastCeasedOn: null,
        particularsRetained: true,
      },
    ];
    membersUnavailable = true;
    showJourney(DESTINATIONS.companyRegisterSetup.path);
    const retryChoices = await screen.findByRole('button', { name: 'Try again' });
    expect(screen.queryByRole('combobox', { name: 'Company shareholder' })).toBeNull();
    membersUnavailable = false;
    fireEvent.click(retryChoices);
    fireEvent.click(await screen.findByRole('link', { name: `${token.name} · ${token.symbol}` }));
    await waitFor(() => expect(screen.queryByLabelText('Class code')).toBeNull());
    expect(await screen.findByLabelText('Record date')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add (shareholder)' }));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: companyMembers[0].name } });
    fireEvent.change(screen.getByLabelText('Residential address'), {
      target: { value: companyMembers[0].residentialAddress },
    });
    enterHolding();
    fireEvent.click(screen.getByRole('button', { name: 'Add (shareholder)' }));
    expect(screen.getByText(/explicitly choose a new shareholder/)).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();
    await choose('Company shareholder', companyMembers[0].name!);
    expect((screen.getByLabelText('Date first added to register') as HTMLInputElement).value).toBe('2020-01-01');
    expect(screen.getByRole('button', { name: 'Add (shareholder)' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Add (shareholder)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add (shareholder)' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Company shareholder' }), {
      target: { value: companyMembers[0].name },
    });
    const duplicate = await screen.findByRole('option', { name: (name) => name.startsWith(companyMembers[0].name!) });
    expect(duplicate.getAttribute('aria-disabled')).toBe('true');
    fireEvent.mouseDown(duplicate);
    expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel (shareholder edit)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledOnce());
    expect((api.post.mock.calls[0][1] as RegisterImportPreparation).members[0].member).toBe(companyMembers[0].member);
  });

  it("fills an award recipient's retained particulars read-only in a new opening", async () => {
    cleanupAndClear(client);
    api.post.mockClear();
    opened = false;
    proposal = undefined;
    companyMembers = [];
    companyMembers = [trustedRecipient];
    const prepareAwardOpening = async (url: string, request: RegisterImportPreparation) => {
      expect(url).toBe(IMPORTS);
      proposal = {
        ...rejected,
        uuid: request.operationId,
        token: request.tokenId,
        preparingAppointment: request.appointment,
        asAt: request.asAt,
        sourceReference: request.sourceReference,
        authorityReference: request.sourceReference,
        registerEvidence: null,
        asicEvidence: null,
        asicIssuedTotal: null,
        asicMemberCount: null,
        status: 'submitted',
        stage: 'submitted',
        correctionOf: null,
        reason: request.reason,
        members: request.members.map((member) => ({ ...member, amountPaid: null })),
      };
      return { data: proposal };
    };
    api.post.mockImplementation(prepareAwardOpening);
    showJourney(importPath);
    fireEvent.click(await screen.findByRole('button', { name: 'Continue' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add (shareholder)' }));
    await choose(
      'Company shareholder',
      `${trustedRecipient.name} · ${trustedRecipient.residentialAddress} · Award recipient without shares`,
      trustedRecipient.name,
    );
    expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe(trustedRecipient.name);
    expect((screen.getByLabelText('Residential address') as HTMLInputElement).value).toBe(
      trustedRecipient.residentialAddress,
    );
    expect((screen.getByLabelText('Name') as HTMLInputElement).readOnly).toBe(true);
    expect((screen.getByLabelText('Residential address') as HTMLInputElement).readOnly).toBe(true);
    for (const label of ['Date first added to register', 'Current shares held'])
      expect((screen.getByLabelText(label) as HTMLInputElement).value).toBe('');
    expect(screen.queryByRole('group', { name: 'Allocation 1' })).toBeNull();
    enterHolding();
    fireEvent.click(screen.getByRole('button', { name: 'Add (shareholder)' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledOnce());
    const awardOpening = api.post.mock.calls[0][1] as RegisterImportPreparation;
    expect(awardOpening.members[0]).toMatchObject({
      member: trustedRecipient.member,
      name: trustedRecipient.name,
      residentialAddress: trustedRecipient.residentialAddress,
      enteredOn: '2020-01-01',
      shares: '600',
    });
    expect(awardOpening.members[0].allotments[0].allottedOn).toBe('2015-01-01');
  });

  it('records an empty opening once, approved and applied together', async () => {
    cleanupAndClear(client);
    api.post.mockClear();
    opened = false;
    proposal = undefined;
    companyMembers = [];
    appointment = { ...appointment, uuid: 'empty-register-appointee', capabilities: ['prepare', 'approve', 'apply'] };
    const previousReads = api.get.getMockImplementation()!;
    api.get.mockImplementation((url, config) =>
      url === REGISTER ? Promise.resolve(dataPage([token])) : previousReads(url, config),
    );
    expect(canOpenEmptyRegister(holders(), token)).toBe(true);
    expect(canOpenEmptyRegister({ ...holders(), initialized: true }, token)).toBe(false);
    let interruptedEmpty = false;
    api.post.mockImplementation(
      async (url: string, body: RegisterImportPreparation | RegisterDecideRequest, config) => {
        config.ledovaSubmissionGuard();
        if (url === IMPORTS) {
          const request = body as RegisterImportPreparation;
          expect(request.members).toEqual([]);
          expect(request.formerMembers).toEqual([]);
          expect(request.correctionOf).toBeUndefined();
          proposal ??= {
            ...rejected,
            uuid: request.operationId,
            preparingAppointment: request.appointment,
            asAt: request.asAt,
            status: 'submitted',
            stage: 'submitted',
            decisions: [],
            reviewedAt: null,
            registerEvidence: null,
            asicEvidence: null,
            asicIssuedTotal: null,
            asicMemberCount: null,
            correctionOf: null,
            reason: request.reason,
            sourceReference: request.sourceReference,
            authorityReference: request.sourceReference,
            members: [],
            formerMembers: [],
          };
          if (!interruptedEmpty) {
            interruptedEmpty = true;
            throw new Error('Interrupted empty opening');
          }
          return { data: proposal };
        }
        const request = body as RegisterDecideRequest;
        expect(request.appointment).toBe(appointment.uuid);
        if (url.endsWith('/decision-preview/'))
          return {
            data: {
              canDecide: true,
              unmetRequirements: [],
              previewDigest: 'e'.repeat(64),
              comparison: [],
              opensRegister: !opened,
              registerSequence: 0,
              importedTotal: '0',
              importedMemberCount: 0,
              statedTotal: null,
              statedMemberCount: null,
              sourceReference: proposal!.sourceReference,
              correctionOf: null,
              correctionAllowed: false,
            },
          };
        if (url.endsWith('/decide/')) {
          proposal = {
            ...proposal!,
            stage: request.kind === 'approve' ? 'approved' : 'applied',
            status: request.kind === 'approve' ? 'submitted' : 'applied',
            reviewedAt: request.kind === 'approve' ? null : '2026-10-14T00:00:00Z',
            decisions: [
              ...proposal!.decisions,
              {
                uuid: crypto.randomUUID(),
                appointment: request.appointment,
                idempotencyKey: request.idempotencyKey,
                kind: request.kind,
                digest: request.previewDigest,
                reason: request.reason ?? '',
                decidedAt: '2026-10-14T00:00:00Z',
                decidedBy: 1,
                decidedByName: 'Example Director',
              },
            ],
          };
          if (request.kind === 'apply') opened = true;
          return { data: proposal };
        }
        throw new Error(`Unexpected empty-opening write ${url}`);
      },
    );
    showJourney(importPath);
    fireEvent.click(await screen.findByRole('button', { name: 'Continue' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByText(/continue with no shareholders/)).toBeTruthy();
    expect(screen.getByText('No shareholders added yet.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Recover saved records' }));
    const emptyConfirm = await screen.findByRole('button', { name: 'Confirm' });
    await waitFor(() => expect((emptyConfirm as HTMLButtonElement).disabled).toBe(false));
    expect(proposal!.members).toEqual([]);
    const emptyRequests = api.post.mock.calls.filter(([url]) => url === IMPORTS).map(([, request]) => request);
    expect(emptyRequests).toHaveLength(2);
    expect(emptyRequests[0]).toEqual(emptyRequests[1]);
    fireEvent.click(emptyConfirm);
    expect(await screen.findByText('No issued shares yet.')).toBeTruthy();
    expect(proposal!.decisions.map((decision) => decision.kind)).toEqual(['approve', 'apply']);
    expect(proposal!.members).toEqual([]);
    expect(api.post.mock.calls.map(([url]) => url)).not.toContain(COMPANY_TOKEN_ENDPOINTS.BASE);
  });

  it('edits and deletes an unopened class against its current version, recovering an uncertain save', async () => {
    cleanupAndClear(client);
    api.post.mockClear();
    lifecycle = {
      ...token,
      name: 'Unopened ordinary shares',
      tokenTypeDisplay: 'Ordinary shares',
      canEditDetails: true,
      canDelete: true,
    };
    let lifecycleGone = false;
    let lifecycleReadRefused = false;
    let lifecycleFailure: number | null = null;
    let lostSave = true;
    const lifecycleDetail = COMPANY_TOKEN_ENDPOINTS.DETAIL(token.uuid);
    api.get.mockImplementation(async (url) => {
      if (url === lifecycleDetail) {
        if (lifecycleGone) throw Object.assign(new Error('Class unavailable'), { response: { status: 404 } });
        if (lifecycleReadRefused) throw new Error('Class read interrupted');
        return { data: lifecycle };
      }
      if (url === COMPANY_TOKEN_ENDPOINTS.HOLDERS(token.uuid))
        return {
          data: {
            ...holders(),
            token: lifecycle,
            initialized: false,
            issuedSupply: null,
            holders: [],
            totalHolders: 0,
          },
        };
      if (url === APPOINTMENTS) return dataPage([appointment]);
      if (url === COMPANY_ENDPOINTS.BASE) return dataPage([company]);
      if (url === REGISTER) return dataPage(lifecycleGone ? [] : [lifecycle]);
      if (url === COMPANY_TOKEN_ENDPOINTS.REGISTER_MEMBERS(token.uuid))
        return { data: { members: [], awardRecipients: [] } };
      return dataPage([]);
    });
    api.patch.mockImplementation(async (url, changes, config) => {
      config.ledovaSubmissionGuard();
      expect(url).toBe(lifecycleDetail);
      expect(changes.expectedUpdatedAt).toBe(lifecycle.updatedAt);
      if (lifecycleFailure)
        throw Object.assign(new Error('Class changes refused'), { response: { status: lifecycleFailure } });
      lifecycle = { ...lifecycle, ...changes, updatedAt: '2026-10-15T00:00:00Z' };
      if (lostSave) {
        lostSave = false;
        throw new Error('Class save response interrupted');
      }
      return { data: lifecycle };
    });
    api.delete.mockImplementation(async (url, config) => {
      config.ledovaSubmissionGuard();
      expect(url).toBe(lifecycleDetail);
      expect(config.params).toEqual({ expected_updated_at: lifecycle.updatedAt });
      lifecycleGone = true;
      return { status: 204 };
    });
    prepareCompanyClient(client);
    render(
      <QueryClientProvider client={client}>
        <ApiClientProvider client={apiClient}>
          <TestRouter initialEntries={[classPath]}>
            <LedgerNavigationProvider>
              <CompanyContextProvider>
                <Link to="/unrelated">Open another page</Link>
                <Routes>
                  <Route path={DESTINATIONS.companyClass.path} element={<ShareClassPage />} />
                  <Route path={DESTINATIONS.companyRegister.path} element={<CompanyRegisterPage />} />
                  <Route path="/unrelated" element={<p>Another page</p>} />
                </Routes>
              </CompanyContextProvider>
            </LedgerNavigationProvider>
          </TestRouter>
        </ApiClientProvider>
      </QueryClientProvider>,
    );
    const setupCard = (await screen.findByRole('heading', { name: 'Ledger setup' })).closest('section')!;
    expect(screen.queryByRole('heading', { name: 'Class details' })).toBeNull();
    expect(within(setupCard).getByText(lifecycle.name)).toBeTruthy();
    const initialDate = within(setupCard).getByLabelText('Record date') as HTMLInputElement;
    expect(initialDate.form?.closest('section')).toBe(setupCard);
    expect(initialDate.closest('form')).toBeNull();
    fireEvent.change(initialDate, { target: { value: '2026-10-14' } });
    fireEvent.click(within(setupCard).getByRole('button', { name: 'Edit (Class details)' }));
    const metadataElement = screen.getByRole('form', { name: 'Edit class details' });
    let metadata = within(metadataElement);
    expect(metadataElement.closest('section')).toBe(setupCard);
    expect(screen.queryByRole('button', { name: 'Continue' })).toBeNull();
    expect(screen.getByRole('button', { name: '2. Class rights' }).matches(':disabled')).toBe(true);
    expect(screen.getByRole('button', { name: '3. Shareholders' }).matches(':disabled')).toBe(true);
    expect(metadata.getByRole('button', { name: 'Save' }).matches(':disabled')).toBe(true);
    expect(document.querySelector('form form')).toBeNull();
    fireEvent.change(metadata.getByLabelText('Class name'), { target: { value: 'Renamed ordinary shares' } });
    fireEvent.change(metadata.getByLabelText('Class code'), { target: { value: 'ORDX' } });
    fireEvent.change(metadata.getByLabelText('Class type'), { target: { value: 'preference' } });
    fireEvent.click(metadata.getByRole('button', { name: 'Save' }));
    await screen.findByRole('button', { name: 'Check original save' });
    expect(api.patch).toHaveBeenCalledOnce();
    expect(metadata.getByLabelText('Class name').matches(':disabled')).toBe(true);
    lifecycleReadRefused = true;
    await act(async () =>
      client.invalidateQueries({ predicate: (query) => (query.state.data as CompanyShareToken)?.uuid === token.uuid }),
    );
    expect(
      await screen.findByText('This share class could not be loaded. It may be unavailable to this account.'),
    ).toBeTruthy();
    expect(document.querySelector('form[aria-label="Edit class details"]')).toBe(metadataElement);
    expect(screen.queryByRole('form', { name: 'Edit class details' })).toBeNull();
    lifecycleReadRefused = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('form', { name: 'Edit class details' })).toBe(metadataElement);
    fireEvent.click(screen.getByRole('link', { name: 'Open another page' }));
    expect(screen.queryByText('Another page')).toBeNull();
    fireEvent.click(metadata.getByRole('button', { name: 'Check original save' }));
    expect(await screen.findByText('Class details saved.')).toBeTruthy();
    expect(api.patch).toHaveBeenCalledOnce();
    expect(screen.queryByRole('form', { name: 'Edit class details' })).toBeNull();
    expect((screen.getByLabelText('Record date') as HTMLInputElement).value).toBe('2026-10-14');
    expect(screen.getByLabelText('Record date')).toBe(initialDate);
    expect(lifecycle).toMatchObject({ name: 'Renamed ordinary shares', symbol: 'ORDX', tokenType: 'preference' });
    fireEvent.click(await screen.findByRole('button', { name: 'Edit (Class details)' }));
    metadata = within(screen.getByRole('form', { name: 'Edit class details' }));
    fireEvent.change(metadata.getByLabelText('Class name'), { target: { value: 'Refused metadata' } });
    for (const status of [409, 403]) {
      lifecycleFailure = status;
      fireEvent.click(metadata.getByRole('button', { name: 'Save' }));
      expect(
        await screen.findByText('The class action could not be confirmed. Check the original request.'),
      ).toBeTruthy();
      await waitFor(() => expect(client.isFetching()).toBe(0));
      expect(lifecycle.name).toBe('Renamed ordinary shares');
    }
    fireEvent.click(metadata.getByRole('button', { name: 'Cancel' }));
    const blockedReason = 'This class has other dependent records and cannot be deleted.';
    const editBlockedReason =
      'Class details can change only while its opening is empty and no dependent records exist.';
    lifecycle = {
      ...lifecycle,
      canEditDetails: false,
      editBlockedReason,
      canDelete: false,
      deletionBlockedReason: blockedReason,
    };
    await act(async () =>
      client.invalidateQueries({ predicate: (query) => (query.state.data as CompanyShareToken)?.uuid === token.uuid }),
    );
    const blockedDeletion = await screen.findByRole('button', { name: 'Delete (share class)' });
    const blockedEdit = screen.getByRole('button', { name: 'Edit (Class details)' });
    expect(blockedEdit.matches(':disabled')).toBe(true);
    expect(document.getElementById(blockedEdit.getAttribute('aria-describedby')!)?.textContent).toBe(editBlockedReason);
    expect(blockedDeletion.matches(':disabled')).toBe(true);
    expect(document.getElementById(blockedDeletion.getAttribute('aria-describedby')!)?.textContent).toBe(blockedReason);
    fireEvent.click(blockedDeletion);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(api.delete).not.toHaveBeenCalled();
    lifecycle = { ...lifecycle, canDelete: true, deletionBlockedReason: null };
    await act(async () =>
      client.invalidateQueries({ predicate: (query) => (query.state.data as CompanyShareToken)?.uuid === token.uuid }),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Delete (share class)' }));
    let deletion = within(await screen.findByRole('dialog', { name: 'Delete Renamed ordinary shares?' }));
    fireEvent.click(deletion.getByRole('button', { name: 'Cancel' }));
    expect(api.delete).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Delete (share class)' }));
    deletion = within(await screen.findByRole('dialog', { name: 'Delete Renamed ordinary shares?' }));
    const detailReadsBeforeDelete = api.get.mock.calls.filter(([url]) => url === lifecycleDetail).length;
    const holdersBeforeDelete = api.get.mock.calls.filter(
      ([url]) => url === COMPANY_TOKEN_ENDPOINTS.HOLDERS(token.uuid),
    ).length;
    fireEvent.click(deletion.getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('Share class deleted.')).toBeTruthy();
    expect(api.delete).toHaveBeenCalledOnce();
    expect(api.get.mock.calls.filter(([url]) => url === lifecycleDetail)).toHaveLength(detailReadsBeforeDelete);
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(api.get.mock.calls.filter(([url]) => url === COMPANY_TOKEN_ENDPOINTS.HOLDERS(token.uuid))).toHaveLength(
      holdersBeforeDelete,
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('link', { name: 'Open another page' }));
    expect(await screen.findByText('Another page')).toBeTruthy();
  });

  it('deletes only the selected unused classes and keeps one with ownership history', async () => {
    cleanupAndClear(client);
    api.patch.mockClear();
    api.delete.mockClear();
    const bulkClasses = ['First unused', 'Second unused', 'Third unused', 'Protected records'].map((name, index) => ({
      ...lifecycle,
      uuid: `selected-${index}`,
      symbol: `SEL${index}`,
      name,
      canDelete: index < 3,
      deletionBlockedReason: index === 3 ? 'This class has ownership history.' : null,
    }));
    let interruptedBulk = false;
    api.get.mockImplementation(async (url) => {
      if (url === REGISTER) {
        return dataPage([
          ...bulkClasses.filter(({ uuid }) => !removedClasses.has(uuid)),
          { ...bulkClasses[0], uuid: 'foreign-class', companyUuid: 'foreign-company', companyName: 'Foreign company' },
        ]);
      }
      if (url === APPOINTMENTS) return dataPage([appointment]);
      const row = bulkClasses.find(({ uuid }) =>
        [COMPANY_TOKEN_ENDPOINTS.DETAIL(uuid), COMPANY_TOKEN_ENDPOINTS.HOLDERS(uuid)].includes(url),
      );
      if (row) {
        if (removedClasses.has(row.uuid))
          throw Object.assign(new Error('Class unavailable'), { response: { status: 404 } });
        return url === COMPANY_TOKEN_ENDPOINTS.DETAIL(row.uuid)
          ? { data: row }
          : {
              data: { ...holders(), token: row, initialized: false, issuedSupply: null, holders: [], totalHolders: 0 },
            };
      }
      return dataPage([]);
    });
    api.delete.mockImplementation(async (url, config) => {
      config.ledovaSubmissionGuard();
      const row = bulkClasses.find(({ uuid }) => COMPANY_TOKEN_ENDPOINTS.DETAIL(uuid) === url)!;
      expect(row?.canDelete).toBe(true);
      expect(config.params).toEqual({ expected_updated_at: row.updatedAt });
      if (row.uuid === 'selected-1') {
        if (refuseBulk) throw Object.assign(new Error('Class changed'), { response: { status: 409 } });
        if (!interruptedBulk) {
          interruptedBulk = true;
          throw new Error('Deletion response interrupted');
        }
      }
      removedClasses.add(row.uuid);
      return { status: 204 };
    });
    showJourney(`/?company=${company.uuid}`);
    expect(await screen.findByRole('link', { name: 'First unused (class details)' })).toBeTruthy();
    expect(screen.queryByRole('checkbox')).toBeNull();
    const selectClasses = screen.getByRole('button', { name: 'Select (share classes)' });
    fireEvent.click(selectClasses);
    expect(screen.queryByRole('link', { name: 'Add (share class)' })).toBeNull();
    fireEvent.click(screen.getByText('Protected records'));
    expect((screen.getByRole('checkbox', { name: /^Select all/ }) as HTMLInputElement).indeterminate).toBe(true);
    expect(screen.queryByRole('button', { name: /Review deletion/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel (selection)' }));
    fireEvent.click(selectClasses);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select all 0 selected' }));
    expect((screen.getByRole('checkbox', { name: 'Select Protected records' }) as HTMLInputElement).checked).toBe(true);
    const reviewDeletion = screen.getByRole('button', { name: 'Review deletion (3)' });
    fireEvent.click(reviewDeletion);
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(reviewDeletion.matches(':disabled')).toBe(false));
    expect(api.delete).not.toHaveBeenCalled();
    fireEvent.click(reviewDeletion);
    bulkDialog = within(await screen.findByRole('dialog', { name: 'Delete 3 share classes?' }));
    expect(bulkDialog.getByText(/This deletes these classes and all their records for everyone/)).toBeTruthy();
    expect(bulkDialog.getByText('Will be kept')).toBeTruthy();
    expect(bulkDialog.getByText(/Protected records/)).toBeTruthy();
    expect(bulkDialog.getByText('This class has ownership history.')).toBeTruthy();
    fireEvent.click(bulkDialog.getByRole('button', { name: 'Delete' }));
    await bulkDialog.findByRole('button', { name: 'Check original deletion' });
    expect(bulkDialog.getByRole('button', { name: 'Cancel' }).matches(':disabled')).toBe(true);
    expect(api.delete.mock.calls.map(([url]) => url)).toEqual([
      COMPANY_TOKEN_ENDPOINTS.DETAIL('selected-0'),
      COMPANY_TOKEN_ENDPOINTS.DETAIL('selected-1'),
    ]);
    await act(async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['register'] }),
        client.invalidateQueries({ queryKey: ['company-appointments'] }),
      ]);
    });
    expect(await screen.findByRole('dialog', { name: 'Delete 3 share classes?' })).toBeTruthy();
    fireEvent.click(bulkDialog.getByRole('button', { name: 'Check original deletion' }));
    fireEvent.click(await bulkDialog.findByRole('button', { name: 'Retry original deletion' }));
    await bulkDialog.findByText('3 deleted · 0 not confirmed');
    expect(api.delete.mock.calls.map(([url]) => url)).toEqual([
      COMPANY_TOKEN_ENDPOINTS.DETAIL('selected-0'),
      COMPANY_TOKEN_ENDPOINTS.DETAIL('selected-1'),
      COMPANY_TOKEN_ENDPOINTS.DETAIL('selected-1'),
      COMPANY_TOKEN_ENDPOINTS.DETAIL('selected-2'),
    ]);
    fireEvent.click(bulkDialog.getByRole('button', { name: 'Close' }));
    expect(await screen.findByText('3 share classes deleted.')).toBeTruthy();
    await waitFor(() => expect(screen.queryByRole('link', { name: 'First unused (class details)' })).toBeNull());
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(screen.getByRole('link', { name: 'Protected records (class details)' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Select (share classes)' })).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
  });

  it('reports a partly refused bulk deletion and keeps the classes it could not delete', async () => {
    cleanupAndClear(client);
    api.delete.mockClear();
    refuseBulk = true;
    removedClasses.clear();
    showJourney(`/?company=${company.uuid}`);
    fireEvent.click(await screen.findByRole('button', { name: 'Select (share classes)' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /^Select all/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Review deletion (3)' }));
    bulkDialog = within(await screen.findByRole('dialog', { name: 'Delete 3 share classes?' }));
    fireEvent.click(bulkDialog.getByRole('button', { name: 'Delete' }));
    await bulkDialog.findByText('1 deleted · 2 not confirmed');
    expect(api.delete.mock.calls.map(([url]) => url)).toEqual([
      COMPANY_TOKEN_ENDPOINTS.DETAIL('selected-0'),
      COMPANY_TOKEN_ENDPOINTS.DETAIL('selected-1'),
    ]);
    fireEvent.click(bulkDialog.getByRole('button', { name: 'Close' }));
    expect(await screen.findByText('1 share class deleted. Remaining classes were kept or need review.')).toBeTruthy();
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(screen.getByRole('link', { name: 'Third unused (class details)' })).toBeTruthy();
  });

  it('offers Add on an empty register and reads no holders', async () => {
    cleanupAndClear(client);
    api.delete.mockClear();
    api.get.mockClear();
    api.get.mockImplementation(async (url) => {
      if (url === REGISTER) return dataPage([]);
      if (url === APPOINTMENTS) return dataPage([appointment]);
      if (url === COMPANY_ENDPOINTS.BASE) return dataPage([company]);
      return dataPage([]);
    });
    prepareCompanyClient(client);
    client.setQueryData(
      ownAppointmentsKey({ userUuid: 'profile-one', ownerAccountUuid: 'account-one' }),
      [appointment],
      {
        updatedAt: Date.now() - 1000,
      },
    );
    render(
      <QueryClientProvider client={client}>
        <ApiClientProvider client={apiClient}>
          <TestRouter initialEntries={[`/?company=${company.uuid}`]}>
            <LedgerNavigationProvider>
              <CompanyContextProvider>
                <CompanyRegisterPage />
              </CompanyContextProvider>
            </LedgerNavigationProvider>
          </TestRouter>
        </ApiClientProvider>
      </QueryClientProvider>,
    );
    expect(await screen.findByText('No share classes yet.')).toBeTruthy();
    expect((await screen.findByRole('link', { name: 'Add (share class)' })).getAttribute('href')).toBe(
      `${DESTINATIONS.companyRegisterSetup.path}?company=${company.uuid}`,
    );
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(api.get.mock.calls.filter(([url]) => url === APPOINTMENTS)).toHaveLength(2);
    expect(api.get.mock.calls.some(([url]) => url.endsWith('/holders/'))).toBe(false);
  });

  it('records class rights during setup under an administration appointment', async () => {
    cleanupAndClear(client);
    appointment = { ...appointment, capabilities: ['admin'] };
    const rightsSetupToken = {
      ...token,
      uuid: crypto.randomUUID(),
      name: 'Setup rights example',
      symbol: 'SRE',
    };
    let rightsSetupCreated = false;
    let rightsSetupAdmin = false;
    let rightsSetupSaved: ClassRightsRevision | null = null;
    api.post.mockClear();
    api.get.mockImplementation(async (url, config) => {
      if (url === REGISTER) return dataPage(rightsSetupCreated ? [rightsSetupToken] : []);
      if (url === COMPANY_TOKEN_ENDPOINTS.REGISTER_PEOPLE) return { data: { company: company.uuid, members: [] } };
      if (url === APPOINTMENTS) return dataPage([appointment]);
      if (url === COMPANY_TOKEN_ENDPOINTS.CLASS_RIGHTS(rightsSetupToken.uuid)) {
        const matches =
          rightsSetupSaved &&
          (!config?.params?.idempotency_key || config.params.idempotency_key === rightsSetupSaved.idempotencyKey);
        return {
          data: {
            ...dataPage(matches ? [rightsSetupSaved] : []).data,
            current: rightsSetupSaved,
            administrationAppointment: rightsSetupAdmin ? appointment.uuid : null,
          },
        };
      }
      if (url === COMPANY_TOKEN_ENDPOINTS.DETAIL(rightsSetupToken.uuid)) return { data: rightsSetupToken };
      if (url === COMPANY_TOKEN_ENDPOINTS.HOLDERS(rightsSetupToken.uuid))
        return {
          data: {
            ...holders(),
            token: rightsSetupToken,
            initialized: false,
            issuedSupply: null,
            holders: [],
            totalHolders: 0,
          },
        };
      if (url === COMPANY_TOKEN_ENDPOINTS.REGISTER_MEMBERS(rightsSetupToken.uuid))
        return { data: { members: [], awardRecipients: [] } };
      return dataPage([]);
    });
    api.post.mockImplementation(async (url, request, config) => {
      config.ledovaSubmissionGuard();
      if (url === COMPANY_TOKEN_ENDPOINTS.BASE) {
        expect(request).toMatchObject({
          company: company.uuid,
          name: rightsSetupToken.name,
          symbol: rightsSetupToken.symbol,
        });
        rightsSetupCreated = true;
        return { data: rightsSetupToken };
      }
      expect(url).toBe(COMPANY_TOKEN_ENDPOINTS.CLASS_RIGHTS(rightsSetupToken.uuid));
      rightsSetupSaved = {
        ...request,
        uuid: crypto.randomUUID(),
        token: rightsSetupToken.uuid,
        revision: request.previousRevision + 1,
        effectiveDate: request.effectiveDate ?? null,
        documentReference: '',
        documents: [],
        recordedBy: 1,
        recordedByName: 'Example Director',
        createdAt: '2026-10-14T00:00:00Z',
      };
      throw new Error('Rights response interrupted after recording');
    });
    showJourney(`${DESTINATIONS.companyRegisterSetup.path}?company=${company.uuid}`);
    fireEvent.click(await screen.findByRole('radio', { name: 'Another class' }));
    fireEvent.change(screen.getByLabelText('Class name'), { target: { value: rightsSetupToken.name } });
    fireEvent.change(screen.getByLabelText('Class code'), { target: { value: rightsSetupToken.symbol } });
    fireEvent.change(screen.getByLabelText('Record date'), { target: { value: '2026-10-13' } });
    expect(api.post).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add (Class rights)' }));
    let setupRightsForm = within(await screen.findByRole('form', { name: 'Edit class rights' }));
    fireEvent.change(setupRightsForm.getByLabelText('Voting'), { target: { value: 'general' } });
    fireEvent.click(setupRightsForm.getByRole('button', { name: 'Save (Class rights)' }));
    expect(
      await setupRightsForm.findByText('The class rights changed. Close this form and reopen the current details.'),
    ).toBeTruthy();
    expect(setupRightsForm.getByRole('button', { name: 'Cancel' }).matches(':disabled')).toBe(false);
    expect(api.post.mock.calls.map(([url]) => url)).toEqual([COMPANY_TOKEN_ENDPOINTS.BASE]);
    expect(
      client
        .getQueryCache()
        .findAll({ queryKey: ['register'], predicate: (query) => query.queryKey.includes('classes') })
        .some((query) => query.state.isInvalidated),
    ).toBe(true);
    expect(
      screen.getByText(
        'The original class details are kept. Retry the original save, or close this form and continue setup.',
      ),
    ).toBeTruthy();
    fireEvent.click(setupRightsForm.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Back (share class)' }));
    expect((screen.getByLabelText('Record date') as HTMLInputElement).value).toBe('2026-10-13');
    expect(screen.getByLabelText('Class name').matches(':disabled')).toBe(true);
    rightsSetupAdmin = true;
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add (Class rights)' }));
    setupRightsForm = within(await screen.findByRole('form', { name: 'Edit class rights' }));
    fireEvent.change(setupRightsForm.getByLabelText('Additional terms'), {
      target: { value: 'Company constitution applies.' },
    });
    fireEvent.change(setupRightsForm.getByLabelText('Effective date'), { target: { value: '2020-01-01' } });
    fireEvent.change(setupRightsForm.getByLabelText('Voting'), { target: { value: 'general' } });
    fireEvent.click(setupRightsForm.getByRole('button', { name: 'Save (Class rights)' }));
    const originalRightsSave = await setupRightsForm.findByRole('button', {
      name: 'Retry original save (Class rights)',
    });
    expect(setupRightsForm.getByRole('button', { name: 'Cancel' }).matches(':disabled')).toBe(true);
    fireEvent.click(originalRightsSave);
    expect(await screen.findByText('Class rights saved.')).toBeTruthy();
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit (Class rights)' })),
    );
    expect(api.post.mock.calls.map(([url]) => url)).toEqual([
      COMPANY_TOKEN_ENDPOINTS.BASE,
      COMPANY_TOKEN_ENDPOINTS.CLASS_RIGHTS(rightsSetupToken.uuid),
    ]);
    expect(api.post.mock.calls[1][1]).toMatchObject({
      attributes: { voting: { type: 'general' } },
      summary: 'Company constitution applies.',
      effectiveDate: '2020-01-01',
    });
  });

  it('recovers an uncertain class creation and refuses member choices after the account changes', async () => {
    cleanupAndClear(client);
    api.post.mockClear();
    let readRefusal: number | null = null;
    api.get.mockImplementation(async (url, config) => {
      config.ledovaSubmissionGuard();
      expect(url).toBe(REGISTER);
      if (readRefusal !== null)
        throw Object.assign(new Error('Recovery read refused'), { response: { status: readRefusal } });
      return dataPage([]);
    });
    api.post.mockImplementation(async () => {
      throw new Error('Class result lost');
    });
    const createHook = () =>
      renderHook(
        ({ classes }) =>
          useNewShareClass({ guard: () => {}, checkCurrent: () => {}, company, classes, started: [], ready: true }),
        {
          initialProps: { classes: [] as Parameters<typeof useNewShareClass>[0]['classes'] },
          wrapper: ({ children }) => <ApiClientProvider client={apiClient}>{children}</ApiClientProvider>,
        },
      );
    const uncertainClass = createHook();
    await act(async () => {
      await expect(uncertainClass.result.current.resolveRegister()).rejects.toThrow('Class result lost');
    });
    uncertainClass.rerender({
      classes: [{ uuid: 'created-class', name: 'Ordinary shares', symbol: 'ORD' }],
    });
    expect(uncertainClass.result.current.symbol).toBe('ORD');
    for (const status of [400, 409]) {
      readRefusal = status;
      await act(async () => {
        await expect(uncertainClass.result.current.resolveRegister()).rejects.toThrow('Recovery read refused');
      });
      expect(uncertainClass.result.current.classLocked).toBe(true);
    }
    readRefusal = null;
    await act(async () => {
      await expect(uncertainClass.result.current.resolveRegister()).rejects.toThrow(/no second creation request/);
    });
    expect(api.post).toHaveBeenCalledOnce();
    uncertainClass.unmount();
    api.post.mockClear();
    let creationRefusal = 400;
    api.post.mockImplementation(async () => {
      throw Object.assign(new Error('Class creation refused'), { response: { status: creationRefusal } });
    });
    const refusedClass = createHook();
    act(() => {
      refusedClass.result.current.setName('Employee shares');
      refusedClass.result.current.setSymbol('EMP');
    });
    for (const status of [400, 409]) {
      creationRefusal = status;
      await act(async () => {
        await expect(refusedClass.result.current.resolveRegister()).rejects.toThrow('Class creation refused');
      });
      expect(refusedClass.result.current.classLocked).toBe(false);
      act(() => refusedClass.result.current.choose('custom'));
    }
    expect(api.post).toHaveBeenCalledTimes(2);
    expect(api.post.mock.calls.map(([, request]) => [request.name, request.symbol])).toEqual([
      ['Ordinary shares', 'ORD'],
      ['Employee shares', 'EMP'],
    ]);
    refusedClass.unmount();
    for (const response of [
      null,
      { members: [] },
      { members: [null], awardRecipients: [] },
      { members: [trustedRecipient], awardRecipients: [awardOnly] },
      { members: [{ ...trustedRecipient, currentShares: '1.5' }], awardRecipients: [] },
      { members: [], awardRecipients: [awardOnly, awardOnly] },
      { members: [], awardRecipients: [{ ...awardOnly, name: '' }] },
    ]) {
      api.get.mockResolvedValue({ data: response });
      await expect(readPeople(apiClient, token.uuid, () => {})).rejects.toThrow(/choices could not be confirmed/);
    }
    const nullableParticulars = { ...trustedRecipient, name: null, residentialAddress: null };
    api.get.mockResolvedValue({ data: { members: [nullableParticulars], awardRecipients: [] } });
    await expect(readPeople(apiClient, token.uuid, () => {})).resolves.toEqual({
      members: [nullableParticulars],
      awardRecipients: [],
    });
    let ownerStillCurrent = true;
    let completeIdentityRead!: () => void;
    api.get.mockImplementation(
      () =>
        new Promise((resolve) => {
          completeIdentityRead = () => resolve({ data: { members: [trustedRecipient], awardRecipients: [] } });
        }),
    );
    const lateIdentityRead = readPeople(apiClient, token.uuid, () => {
      if (!ownerStillCurrent) throw new Error('The account changed before recipient choices returned.');
    });
    ownerStillCurrent = false;
    completeIdentityRead();
    await expect(lateIdentityRead).rejects.toThrow(/account changed/);
  });
});
