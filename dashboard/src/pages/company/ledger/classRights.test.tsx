import { LedgerLocation, shareholderRegisters } from '../../../testSupport/ledger';

import {
  COMPANY_TOKEN_ENDPOINTS,
  USER_PREFERENCES_QUERY_KEY,
  USER_PREFERENCES_ENDPOINTS,
  type ClassRightsRevision,
  type ClassRightsDocument,
  type ClassRightsRequest,
  importRegisterKey,
} from '@ledova/shared';
import { focusManager, onlineManager } from '@tanstack/react-query';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Link } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import CompanyRegisterPage from '.';
import { ShareClass } from './detail/ShareClass';
import { companyPreferences } from '../../../testSupport/company';
import { client, installLedgerHarness, show } from '../../../testSupport/ledgerHarness';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() }));
vi.mock('@services/apiClient', () => ({ default: api }));
installLedgerHarness(api, <CompanyRegisterPage />);

it("retries a failed ownership read, refuses another company's class, and records class rights with a retried save", async () => {
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
  const { ordinary, former } = shareholderRegisters();
  let pauseHolders = false;
  let failInitialHolders = true;
  let releaseHolders!: () => void;
  let rights: ClassRightsRevision[] = [];
  const rightsFile = new File(['%PDF-1.4 class rights'], 'constitution.pdf', { type: 'application/pdf' });
  const rightsEvidence = crypto.randomUUID();
  const rightsDocument: ClassRightsDocument = {
    evidence: rightsEvidence,
    company: 'harbour',
    providedBy: 'company',
    documentType: 'class_rights',
    name: rightsFile.name,
    fileSize: rightsFile.size,
    mimeType: rightsFile.type,
    sha256: 'b'.repeat(64),
  };
  let rightsFileGuard = () => {};
  let rightsAppointment: string | null = 'rights-administrator';
  let pauseRights = false;
  let failRights = false;
  let releaseRights!: () => void;
  const rightsResponse = (key?: unknown) => ({
    data: {
      results: key ? rights.filter((revision) => revision.idempotencyKey === key) : rights,
      count: key ? rights.filter((revision) => revision.idempotencyKey === key).length : rights.length,
      next: null,
      previous: null,
      current: rights[0] ?? null,
      administrationAppointment: rightsAppointment,
    },
  });
  api.get
    .mockReset()
    .mockImplementation(
      async (url: string, config?: { params?: Record<string, unknown>; ledovaSubmissionGuard?: () => void }) => {
        if (url === COMPANY_TOKEN_ENDPOINTS.CLASS_RIGHTS_FILE('ordinary')) {
          rightsFileGuard = config?.ledovaSubmissionGuard as () => void;
          rightsFileGuard();
          return { data: new Blob(['%PDF-1.4 class rights'], { type: 'application/pdf' }) };
        }
        if (url === COMPANY_TOKEN_ENDPOINTS.CLASS_RIGHTS('ordinary')) {
          if (failRights) throw new Error('Synthetic class rights read refused');
          return pauseRights
            ? new Promise((resolve) => {
                releaseRights = () => resolve(rightsResponse(config?.params?.idempotency_key));
              })
            : rightsResponse(config?.params?.idempotency_key);
        }
        if (url === COMPANY_TOKEN_ENDPOINTS.DETAIL('ordinary'))
          return {
            data: {
              ...ordinary.token,
              company: 'harbour',
              companyUuid: 'harbour',
              companyName: 'Harbour Example Pty Ltd',
              isOwner: true,
              tokenTypeDisplay: 'Ordinary shares',
              isTransferable: false,
              isDivisible: false,
              decimals: 0,
            },
          };
        if (url === COMPANY_TOKEN_ENDPOINTS.HOLDERS('ordinary')) {
          if (failInitialHolders) throw new Error('Synthetic ownership read refused');
          return pauseHolders
            ? new Promise((resolve) => {
                releaseHolders = () => resolve({ data: ordinary });
              })
            : { data: ordinary };
        }
        return { data: { results: [], count: 0, next: null, previous: null } };
      },
    );
  show(
    'investor',
    <>
      <ShareClass uuid="ordinary" />
      <LedgerLocation />
      <Link to="/?company=inland">Open conflicting class company</Link>
      <Link to="/?company=harbour">Open actual class company</Link>
    </>,
    'Share class',
  );
  const initialOwnershipError = await screen.findByText('The current ownership could not be loaded.');
  expect(screen.queryByRole('region', { name: 'Current ownership' })).toBeNull();
  failInitialHolders = false;
  fireEvent.click(within(initialOwnershipError.closest('[role="alert"]')!).getByRole('button', { name: 'Try again' }));
  expect(await screen.findByRole('region', { name: 'Current ownership' })).toBeTruthy();
  expect(screen.queryByText('The current ownership could not be loaded.')).toBeNull();
  await screen.findByText('No rights recorded.');
  await waitFor(() =>
    expect(JSON.parse(screen.getByLabelText('Ledger location').textContent!).search).toBe('?company=harbour'),
  );
  fireEvent.click(screen.getByRole('link', { name: 'Open conflicting class company' }));
  expect(await screen.findByText('This share class is not in a register you can read.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /^(Add|Edit) \(Class rights\)$/ })).toBeNull();
  expect(screen.queryByRole('region', { name: 'Current ownership' })).toBeNull();
  fireEvent.click(screen.getByRole('link', { name: 'Open actual class company' }));
  await screen.findByText('No rights recorded.');
  fireEvent.click(screen.getByRole('button', { name: 'Add (Class rights)' }));
  let rightsForm = within(await screen.findByRole('form', { name: 'Edit class rights' }));
  expect(document.activeElement).toBe(rightsForm.getByLabelText('Voting'));
  expect(rightsForm.queryByLabelText(/document reference/i)).toBeNull();
  expect(rightsForm.queryAllByLabelText('Conditions')).toHaveLength(0);
  expect(rightsForm.getAllByLabelText('Additional terms')).toHaveLength(1);
  for (const label of ['Voting', 'Dividends', 'Capital on winding-up', 'Transfers', 'Conversion', 'Redemption'])
    expect((rightsForm.getByLabelText(label) as HTMLSelectElement).value).toBe('not_recorded');
  fireEvent.change(rightsForm.getByLabelText('Voting'), { target: { value: 'general' } });
  fireEvent.change(rightsForm.getByLabelText('Votes per share on a poll'), { target: { value: '1' } });
  fireEvent.change(rightsForm.getByLabelText('Dividends'), { target: { value: 'preferential' } });
  const dividendFields = within(rightsForm.getByRole('group', { name: 'Dividends rights' }));
  fireEvent.change(dividendFields.getByLabelText('Preference measure'), { target: { value: 'rate' } });
  fireEvent.change(dividendFields.getByLabelText('Calculation basis'), { target: { value: 'Paid-up capital' } });
  fireEvent.click(rightsForm.getByRole('button', { name: 'Save (Class rights)' }));
  await dividendFields.findByText('Enter a value for the selected preference measure.');
  expect(api.post).not.toHaveBeenCalled();
  fireEvent.change(rightsForm.getByLabelText('Dividends'), { target: { value: 'participating' } });
  fireEvent.change(rightsForm.getByLabelText('Capital on winding-up'), { target: { value: 'residual' } });
  fireEvent.change(rightsForm.getByLabelText('Transfers'), { target: { value: 'restricted' } });
  fireEvent.click(rightsForm.getByLabelText('Board consent'));
  fireEvent.change(rightsForm.getByLabelText('Conversion'), { target: { value: 'none' } });
  fireEvent.change(rightsForm.getByLabelText('Redemption'), { target: { value: 'not_redeemable' } });
  fireEvent.change(rightsForm.getByLabelText('Effective date'), { target: { value: '2026-10-21' } });
  fireEvent.change(rightsForm.getByLabelText('Additional terms'), {
    target: { value: '  Each share has one vote.  ' },
  });
  fireEvent.click(rightsForm.getByRole('button', { name: 'Add document' }));
  expect(document.activeElement).toBe(rightsForm.getByLabelText('File'));
  fireEvent.change(rightsForm.getByLabelText('File'), { target: { files: [rightsFile] } });
  await waitFor(() => expect(client.isFetching()).toBe(0));
  const editingForm = screen.getByRole('form', { name: 'Edit class rights' });
  const termsControl = rightsForm.getByLabelText('Additional terms');
  termsControl.focus();
  const readsBeforeFocus = api.get.mock.calls.length;
  await act(async () => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
    window.dispatchEvent(new Event('focus'));
    await new Promise((resolve) => setTimeout(resolve, 10));
  });
  expect(api.get.mock.calls).toHaveLength(readsBeforeFocus);
  expect(screen.getByRole('form', { name: 'Edit class rights' })).toBe(editingForm);
  expect(rightsForm.getByText(rightsFile.name)).toBeTruthy();
  expect(document.activeElement).toBe(termsControl);
  expect(screen.queryByRole('button', { name: /^Refresh / })).toBeNull();
  api.post.mockImplementation(async (url: string, body: ClassRightsRequest | FormData, config) => {
    config?.ledovaSubmissionGuard();
    if (url === COMPANY_TOKEN_ENDPOINTS.REGISTER_EVIDENCE) {
      const upload = body as FormData;
      expect(upload.get('company_id')).toBe('harbour');
      expect(upload.get('appointment')).toBe('rights-administrator');
      expect(upload.get('kind')).toBe('class_rights');
      expect(upload.get('file')).toBe(rightsFile);
      expect(config).toEqual(expect.objectContaining({ ledovaSubmissionGuard: expect.any(Function) }));
      return {
        data: {
          uuid: rightsEvidence,
          company: 'harbour',
          appointment: 'rights-administrator',
          idempotencyKey: upload.get('idempotency_key'),
          kind: 'class_rights',
          fileSize: rightsFile.size,
          mimeType: rightsFile.type,
          originalFilename: rightsFile.name,
          providedBy: 'company',
          sha256: rightsDocument.sha256,
          createdAt: '2026-10-21T00:00:00Z',
        },
      };
    }
    if (url !== COMPANY_TOKEN_ENDPOINTS.CLASS_RIGHTS('ordinary')) throw new Error(`Unexpected POST ${url}`);
    const request = body as ClassRightsRequest;
    expect(request).not.toHaveProperty('documentReference');
    const revision: ClassRightsRevision = {
      uuid: `rights-${request.previousRevision + 1}`,
      token: 'ordinary',
      revision: request.previousRevision + 1,
      summary: request.summary,
      attributes: request.attributes ?? {},
      effectiveDate: request.effectiveDate ?? null,
      documentReference: request.documentReference ?? '',
      documents:
        request.documents?.map((evidence) => {
          expect(evidence).toBe(rightsEvidence);
          return rightsDocument;
        }) ?? [],
      idempotencyKey: request.idempotencyKey,
      appointment: request.appointment,
      recordedBy: 1,
      recordedByName: 'Example Director',
      createdAt: '2026-10-21T00:00:00Z',
    };
    rights = [revision, ...rights];
    if (rights.length === 1) throw new Error('Synthetic interrupted class rights response');
    return { data: revision };
  });
  fireEvent.click(rightsForm.getByRole('button', { name: 'Save (Class rights)' }));
  await rightsForm.findByRole('button', { name: 'Retry original save (Class rights)' });
  expect((rightsForm.getByLabelText('Additional terms') as HTMLTextAreaElement).disabled).toBe(true);
  expect((rightsForm.getByLabelText('Voting') as HTMLSelectElement).disabled).toBe(true);
  expect((rightsForm.getByRole('button', { name: 'Add document' }) as HTMLButtonElement).disabled).toBe(true);
  expect((rightsForm.getByRole('button', { name: 'Cancel' }) as HTMLButtonElement).disabled).toBe(true);
  pauseRights = true;
  let refreshingRights!: Promise<void>;
  act(() => {
    refreshingRights = client.refetchQueries({ queryKey: ['class-rights'] });
  });
  await waitFor(() => expect(releaseRights).toBeTypeOf('function'));
  expect(screen.queryByRole('form', { name: 'Edit class rights' })).toBeNull();
  expect(document.body.textContent).not.toContain('Each share has one vote.');
  expect(screen.queryByText(rightsFile.name)).toBeNull();
  pauseRights = false;
  await act(async () => {
    releaseRights();
    await refreshingRights;
  });
  rightsForm = within(await screen.findByRole('form', { name: 'Edit class rights' }));
  const originalAttributes = rights[0].attributes;
  rights[0] = { ...rights[0], attributes: { voting: { type: 'general', votesPerShare: '2' } } };
  fireEvent.click(rightsForm.getByRole('button', { name: 'Retry original save (Class rights)' }));
  await rightsForm.findByText('The original class rights receipt did not match. Retry the original save.');
  expect(api.post.mock.calls.filter(([url]) => url === COMPANY_TOKEN_ENDPOINTS.CLASS_RIGHTS('ordinary'))).toHaveLength(
    1,
  );
  rights[0] = { ...rights[0], attributes: originalAttributes };
  rightsAppointment = null;
  fireEvent.click(rightsForm.getByRole('button', { name: 'Retry original save (Class rights)' }));
  await screen.findByText('Class rights saved.');
  await waitFor(() => expect(screen.queryByRole('form', { name: 'Edit class rights' })).toBeNull());
  expect(api.post.mock.calls.filter(([url]) => url === COMPANY_TOKEN_ENDPOINTS.REGISTER_EVIDENCE)).toHaveLength(1);
  expect(api.post.mock.calls.filter(([url]) => url === COMPANY_TOKEN_ENDPOINTS.CLASS_RIGHTS('ordinary'))).toHaveLength(
    1,
  );
  expect(rights[0].summary).toBe('Each share has one vote.');
  expect(rights[0].documentReference).toBe('');
  expect(rights[0].documents).toEqual([rightsDocument]);
  expect(rights[0].attributes).toEqual({
    voting: { type: 'general', votesPerShare: '1' },
    dividends: { type: 'participating' },
    capital: { type: 'residual' },
    transfers: { type: 'restricted', boardConsent: true },
    conversion: { type: 'none' },
    redemption: { type: 'not_redeemable' },
  });
  expect(rights[0].effectiveDate).toBe('2026-10-21');
  expect(screen.getAllByText(rightsFile.name)).toHaveLength(1);
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:class-rights');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  fireEvent.click(screen.getByRole('button', { name: 'Download (constitution.pdf)' }));
  await waitFor(() => expect(URL.createObjectURL).toHaveBeenCalledOnce());
  expect(api.get).toHaveBeenCalledWith(
    COMPANY_TOKEN_ENDPOINTS.CLASS_RIGHTS_FILE('ordinary'),
    expect.objectContaining({
      params: { revision: rights[0].uuid, evidence: rightsEvidence },
      responseType: 'blob',
      ledovaSubmissionGuard: expect.any(Function),
    }),
  );
  expect(screen.queryByRole('button', { name: /^(Add|Edit) \(Class rights\)$/ })).toBeNull();
  rightsAppointment = 'rights-administrator';
  await act(async () => {
    await client.refetchQueries({ queryKey: ['class-rights'] });
  });
  fireEvent.click(await screen.findByRole('button', { name: 'Edit (Class rights)' }));
  rightsForm = within(await screen.findByRole('form', { name: 'Edit class rights' }));
  expect(rightsForm.getAllByText(rightsFile.name)).toHaveLength(1);
  expect(rightsForm.queryByLabelText('File')).toBeNull();
  const earlierSummary = '📘'.repeat(4000);
  const earlierCapitalTerms = '📄'.repeat(2000);
  const combinedTerms = [
    ...['Voting', 'Dividends', 'Capital on winding-up', 'Transfers', 'Conversion', 'Redemption'].map(
      (label) => `${label}: ${earlierCapitalTerms}`,
    ),
    earlierSummary,
  ].join('\n\n');
  rights = [
    {
      ...rights[0],
      uuid: 'rights-2',
      revision: 2,
      idempotencyKey: 'another-edit',
      summary: earlierSummary,
      attributes: {
        ...rights[0].attributes,
        voting: { type: 'general', votesPerShare: '1', conditions: earlierCapitalTerms },
        dividends: { type: 'participating', conditions: earlierCapitalTerms },
        capital: { type: 'residual', conditions: earlierCapitalTerms },
        transfers: {
          type: 'restricted',
          boardConsent: true,
          preEmption: false,
          conditions: earlierCapitalTerms,
        },
        conversion: { type: 'none', conditions: earlierCapitalTerms },
        redemption: { type: 'not_redeemable', conditions: earlierCapitalTerms },
      },
    },
    ...rights,
  ];
  await act(async () => {
    await client.refetchQueries({ queryKey: ['class-rights'] });
  });
  rightsForm = within(await screen.findByRole('form', { name: 'Edit class rights' }));
  expect((rightsForm.getByRole('button', { name: 'Save (Class rights)' }) as HTMLButtonElement).disabled).toBe(true);
  await rightsForm.findByText(/The class rights or your administrator access changed/);
  fireEvent.click(rightsForm.getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(screen.queryByRole('form', { name: 'Edit class rights' })).toBeNull());
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit (Class rights)' }));
  fireEvent.click(screen.getByRole('button', { name: 'Edit (Class rights)' }));
  rightsForm = within(await screen.findByRole('form', { name: 'Edit class rights' }));
  expect((rightsForm.getByLabelText('Additional terms') as HTMLTextAreaElement).value).toBe(combinedTerms);
  expect(combinedTerms.length).toBeGreaterThan(20000);
  expect(rightsForm.queryAllByLabelText('Conditions')).toHaveLength(0);
  const editedTerms = `${combinedTerms}\n\nReviewed for the demo.`;
  fireEvent.change(rightsForm.getByLabelText('Additional terms'), { target: { value: editedTerms } });
  fireEvent.click(rightsForm.getByRole('button', { name: 'Save (Class rights)' }));
  await waitFor(() => expect(screen.queryByRole('form', { name: 'Edit class rights' })).toBeNull());
  expect(rights[0].documents).toEqual([rightsDocument]);
  expect(rights[0].summary).toBe(editedTerms);
  expect(rights[0].attributes.capital).not.toHaveProperty('conditions');
  expect(rights[0].attributes.transfers).not.toHaveProperty('conditions');
  expect(rights[1].summary).toBe(earlierSummary);
  expect(rights[1].attributes.capital?.conditions).toBe(earlierCapitalTerms);
  expect(rights[1].attributes.transfers?.conditions).toBe(earlierCapitalTerms);
  expect(rights[0].attributes.transfers?.preEmption).toBe(false);
  expect(api.post.mock.calls.filter(([url]) => url === COMPANY_TOKEN_ENDPOINTS.REGISTER_EVIDENCE)).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Edit (Class rights)' }));
  rightsForm = within(await screen.findByRole('form', { name: 'Edit class rights' }));
  expect((rightsForm.getByLabelText('Additional terms') as HTMLTextAreaElement).value).toBe(editedTerms);
  fireEvent.change(rightsForm.getByLabelText('Additional terms'), { target: { value: '' } });
  fireEvent.click(rightsForm.getByRole('button', { name: 'Remove (document 1)' }));
  fireEvent.click(rightsForm.getByRole('button', { name: 'Save (Class rights)' }));
  await waitFor(() => expect(screen.queryByRole('form', { name: 'Edit class rights' })).toBeNull());
  expect(rights[0].summary).toBe('');
  expect(rights[0].documentReference).toBe('');
  expect(rights[0].documents).toEqual([]);
  expect(screen.queryByRole('button', { name: 'Download (constitution.pdf)' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /^Show previous versions/ }));
  expect(screen.getByText('Each share has one vote.')).toBeTruthy();
  const originalVersion = screen.getByText('Version 1').closest('li')!;
  fireEvent.click(within(originalVersion).getByRole('button', { name: 'Download (constitution.pdf)' }));
  await waitFor(() => expect(URL.createObjectURL).toHaveBeenCalledTimes(2));
  expect(api.get).toHaveBeenLastCalledWith(
    COMPANY_TOKEN_ENDPOINTS.CLASS_RIGHTS_FILE('ordinary'),
    expect.objectContaining({ params: { revision: 'rights-1', evidence: rightsEvidence } }),
  );
  failRights = true;
  await act(async () => {
    await client.refetchQueries({ queryKey: ['class-rights'] });
  });
  await screen.findByText('The class rights could not be loaded. They may be unavailable to this account.');
  expect(screen.queryByText('Each share has one vote.')).toBeNull();
  expect(screen.queryByText(rightsFile.name)).toBeNull();
  expect(screen.queryByRole('button', { name: /^(Add|Edit) \(Class rights\)$/ })).toBeNull();
  failRights = false;
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await screen.findByRole('button', { name: 'Edit (Class rights)' });
  const ownership = await screen.findByRole('region', { name: 'Current ownership' });
  expect(within(ownership).getByText('9,007,199,254,741,018')).toBeTruthy();
  expect(within(ownership).getByText('26')).toBeTruthy();
  expect(screen.queryByRole('table', { name: 'Company shareholders' })).toBeNull();
  expect(screen.queryByText('Example Member')).toBeNull();
  expect(screen.queryByText(former.name)).toBeNull();
  expect(screen.getByRole('link', { name: 'Back to Ledger' }).getAttribute('href')).toBe(
    '/company/ledger?company=harbour',
  );
  await waitFor(() => expect(client.isFetching()).toBe(0));

  pauseHolders = true;
  const holderKey = importRegisterKey({ userUuid: 'profile-one', ownerAccountUuid: 'account-one' }, 'ordinary');
  let refreshing!: Promise<void>;
  act(() => {
    refreshing = client.refetchQueries({ queryKey: holderKey, exact: true });
  });
  await waitFor(() => expect(releaseHolders).toBeTypeOf('function'));
  expect(screen.queryByRole('region', { name: 'Current ownership' })).toBeNull();
  expect(screen.queryByText('Example Member')).toBeNull();
  for (const text of [former.name, former.member!]) expect(screen.queryByText(text)).toBeNull();
  await act(async () => {
    releaseHolders();
    await refreshing;
  });
  expect(await screen.findByRole('region', { name: 'Current ownership' })).toBeTruthy();
  const preferenceResponse = client.getQueryData(USER_PREFERENCES_QUERY_KEY);
  const classRead = api.get.getMockImplementation()!;
  let pausePreferences = true;
  let refusePreferences!: () => void;
  api.get.mockImplementation((url: string, config?: unknown) => {
    if (url === USER_PREFERENCES_ENDPOINTS.BASE)
      return pausePreferences
        ? new Promise((_resolve, reject) => {
            refusePreferences = () => reject(new Error('Synthetic current account read refused'));
          })
        : Promise.resolve(preferenceResponse);
    return classRead(url, config);
  });
  expect(screen.getByRole('region', { name: 'Current ownership' })).toBeTruthy();
  let refreshingPreferences!: Promise<void>;
  act(() => {
    refreshingPreferences = client.refetchQueries({ queryKey: USER_PREFERENCES_QUERY_KEY, exact: true });
  });
  await waitFor(() => expect(refusePreferences).toBeTypeOf('function'));
  expect(screen.queryByRole('region', { name: 'Current ownership' })).toBeNull();
  expect(screen.queryByText('Example Member')).toBeNull();
  for (const text of [former.name, former.member!]) expect(screen.queryByText(text)).toBeNull();
  await act(async () => {
    refusePreferences();
    await refreshingPreferences;
  });
  expect(client.getQueryState(USER_PREFERENCES_QUERY_KEY)?.status).toBe('error');
  expect(client.getQueryData(USER_PREFERENCES_QUERY_KEY)).toBe(preferenceResponse);
  expect(screen.queryByRole('region', { name: 'Current ownership' })).toBeNull();
  expect(screen.queryByText('Example Member')).toBeNull();
  for (const text of [former.name, former.member!]) expect(screen.queryByText(text)).toBeNull();
  pausePreferences = false;
  await act(async () => {
    await client.refetchQueries({ queryKey: USER_PREFERENCES_QUERY_KEY, exact: true });
  });
  expect(await screen.findByRole('region', { name: 'Current ownership' })).toBeTruthy();
  pauseHolders = false;
  try {
    expect(screen.getByRole('region', { name: 'Current ownership' })).toBeTruthy();
    await act(async () => {
      onlineManager.setOnline(false);
      await client.refetchQueries({ queryKey: USER_PREFERENCES_QUERY_KEY, exact: true });
    });
    expect(client.getQueryState(USER_PREFERENCES_QUERY_KEY)?.status).toBe('success');
    expect(client.getQueryState(USER_PREFERENCES_QUERY_KEY)?.fetchStatus).toBe('paused');
    expect(client.getQueryData(USER_PREFERENCES_QUERY_KEY)).toBe(preferenceResponse);
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Current ownership' })).toBeNull());
    expect(screen.queryByText('Example Member')).toBeNull();
    for (const text of [former.name, former.member!]) expect(screen.queryByText(text)).toBeNull();
    await act(async () => onlineManager.setOnline(true));
    await waitFor(() => expect(client.getQueryState(USER_PREFERENCES_QUERY_KEY)?.fetchStatus).toBe('idle'));
    expect(await screen.findByRole('region', { name: 'Current ownership' })).toBeTruthy();
  } finally {
    act(() => onlineManager.setOnline(true));
  }

  pauseRights = true;
  let lateRights!: Promise<void>;
  act(() => {
    lateRights = client.refetchQueries({ queryKey: ['class-rights'] });
  });
  await waitFor(() => expect(releaseRights).toBeTypeOf('function'));
  const releasePreviousRights = releaseRights;
  failRights = true;
  const nextPreferences = companyPreferences('investor');
  act(() =>
    client.setQueryData(USER_PREFERENCES_QUERY_KEY, {
      data: {
        ...nextPreferences,
        userProfile: 'profile-two',
        userAccount: { ...nextPreferences.userAccount!, uuid: 'account-two' },
      },
    }),
  );
  await act(async () => {
    releasePreviousRights();
    await lateRights;
  });
  expect(screen.queryByText('Each share has one vote.')).toBeNull();
  expect(screen.queryByText(rightsFile.name)).toBeNull();
  expect(() => rightsFileGuard()).toThrow(/signed-in account changed/);
  expect(screen.queryByRole('button', { name: /^(Add|Edit) \(Class rights\)$/ })).toBeNull();
  expect(api.post).toHaveBeenCalledTimes(4);
  expect(
    api.post.mock.calls.every(([url]) =>
      [COMPANY_TOKEN_ENDPOINTS.CLASS_RIGHTS('ordinary'), COMPANY_TOKEN_ENDPOINTS.REGISTER_EVIDENCE].includes(url),
    ),
  ).toBe(true);
});
