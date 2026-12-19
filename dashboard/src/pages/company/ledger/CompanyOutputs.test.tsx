import {
  certificateContext as entryContext,
  COMPANY_ENDPOINTS,
  COMPANY_TOKEN_ENDPOINTS,
  AUTH_QUERY_KEY,
  USER_PREFERENCES_QUERY_KEY,
  DESTINATIONS,
  registerKey,
  registerClassesKey,
  ownershipCompaniesKey,
  useOwnershipCompanies,
  type UserPreferences,
} from '@ledova/shared';
import { QueryClient } from '@tanstack/react-query';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { OUTPUT_APPOINTMENT, OUTPUT_ENTRY, OUTPUT_PREVIEW, OUTPUT_REGISTER } from '../../../testSupport/company';
import {
  MEMBER_RECORD,
  MEMBER_ENTRY,
  companyRecord,
  prepareCompanyClient,
  renderCompanyPage,
} from '../../../testSupport/company';
import { cleanupAndClear } from '../../../testSupport/cleanup';
import { ClassCertificate } from '../../documents/certificates/ClassCertificate';
import { CompanyPack } from './CompanyPack';
import CertificatesPage from '../../documents/certificates';
import { CompanyContext, type CompanyContextValue } from '@hooks/useCompanyContext';
import { MemberRecordsProvider } from '@components/member-records/MemberRecordsProvider';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@services/apiClient', () => ({ default: api }));
const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
let release: (() => void) | undefined;
afterEach(async () => {
  await act(async () => release?.());
  release = undefined;
  cleanupAndClear(client);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('downloads exact unsigned outputs and refuses late files after source or current account read loss', async () => {
  prepareCompanyClient(client);
  const certificate = COMPANY_TOKEN_ENDPOINTS.REGISTER_CERTIFICATE(OUTPUT_REGISTER.token.uuid);
  const pack = COMPANY_ENDPOINTS.PACK(OUTPUT_APPOINTMENT.company);
  const pdf = new Blob(['%PDF synthetic unsigned'], { type: 'application/pdf' });
  const zip = new Blob(['PK synthetic archive'], { type: 'application/zip' });
  const createObjectURL = vi.fn(() => 'blob:synthetic');
  vi.stubGlobal('URL', { createObjectURL, revokeObjectURL: vi.fn() });
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  api.get.mockReset().mockImplementation(async (url) => {
    if (url === '/api/v1/company-authority/appointments/')
      return { data: { results: [OUTPUT_APPOINTMENT], next: null } };
    if (url === certificate) return { data: OUTPUT_PREVIEW };
    if (url === COMPANY_ENDPOINTS.PACKS(OUTPUT_APPOINTMENT.company))
      return {
        data: {
          packs: [
            {
              digest: 'a'.repeat(64),
              preparedAt: '2026-10-29T08:00:00Z',
              preparedByName: 'Example Director',
              instruction: 'SYNTHETIC-EARLIER-PACK',
              recipient: 'Synthetic pack recipient',
              classes: 2,
            },
          ],
        },
      };
    throw new Error(`Unexpected GET ${url}`);
  });
  api.post.mockReset().mockImplementation(async (url) => ({ data: url === certificate ? pdf : zip }));
  function Outputs() {
    const [certificateReady, setCertificateReady] = useState(true);
    return (
      <>
        <button type="button" onClick={() => setCertificateReady(false)}>
          Hide certificate task
        </button>
        <ClassCertificate
          sourceKey="synthetic"
          register={OUTPUT_REGISTER}
          entry={OUTPUT_ENTRY}
          guard={() => {}}
          sourceReady={certificateReady}
        />
        <CompanyPack
          owner={{ userUuid: 'profile-one', ownerAccountUuid: 'account-one' }}
          guard={() => {}}
          company={OUTPUT_APPOINTMENT.company}
          sourceReady
        />
      </>
    );
  }
  renderCompanyPage(client, <Outputs />, 'Register outputs');
  expect(await screen.findByText('For Synthetic pack recipient')).toBeTruthy();
  expect(screen.getByText('Instruction: SYNTHETIC-EARLIER-PACK')).toBeTruthy();
  const certificateContext = `unsigned certificate for ${entryContext(OUTPUT_ENTRY)}`;
  fireEvent.click(screen.getByRole('button', { name: /Prepare \(certificate for/ }));
  fireEvent.click(screen.getByRole('button', { name: `Cancel (${certificateContext})` }));
  expect(screen.queryByRole('form', { name: `Unsigned certificate for ${entryContext(OUTPUT_ENTRY)}` })).toBeNull();
  expect(api.post).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: /Prepare \(certificate for/ }));
  const certificateForm = screen.getByRole('form', {
    name: `Unsigned certificate for ${entryContext(OUTPUT_ENTRY)}`,
  });
  const certificateControls = within(certificateForm);
  expect(certificateControls.queryByRole('textbox')).toBeNull();
  fireEvent.submit(certificateForm);
  await certificateControls.findByRole('button', { name: `Download (${certificateContext})` });
  expect(api.post).not.toHaveBeenCalled();
  await act(async () => {
    fireEvent.submit(certificateForm);
  });
  expect(api.post).not.toHaveBeenCalled();
  expect(certificateControls.queryByRole('button', { name: `Edit (${certificateContext})` })).toBeNull();
  const download = await certificateControls.findByRole('button', { name: `Download (${certificateContext})` });
  expect(api.post).not.toHaveBeenCalled();
  fireEvent.click(download);
  await waitFor(() => expect(createObjectURL).toHaveBeenCalledWith(pdf));
  expect(api.post).toHaveBeenCalledWith(
    certificate,
    {
      sequence: OUTPUT_ENTRY.sequence,
      appointment: OUTPUT_APPOINTMENT.uuid,
      sourceDigest: OUTPUT_PREVIEW.sourceDigest,
    },
    expect.objectContaining({ responseType: 'blob', ledovaSubmissionGuard: expect.any(Function) }),
  );
  api.post.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        release = () => resolve({ data: pdf });
      }),
  );
  fireEvent.click(certificateControls.getByRole('button', { name: `Preview (${certificateContext})` }));
  fireEvent.click(await certificateControls.findByRole('button', { name: `Download (${certificateContext})` }));
  await waitFor(() => expect(release).toBeTypeOf('function'));
  const certificateSignal = api.post.mock.calls.at(-1)![2].signal as AbortSignal;
  fireEvent.click(screen.getByRole('button', { name: 'Hide certificate task' }));
  expect(certificateSignal.aborted).toBe(true);
  expect(screen.queryByLabelText('Instruction reference')).toBeNull();
  expect(screen.getByRole('button', { name: /Prepare \(certificate for/ }).matches(':disabled')).toBe(true);
  await act(async () => release!());
  release = undefined;
  expect(createObjectURL).toHaveBeenCalledTimes(1);
  fireEvent.click(await screen.findByRole('button', { name: 'Prepare (company pack)' }));
  expect(screen.queryByRole('button', { name: 'Refresh pack appointment' })).toBeNull();
  fireEvent.change(await screen.findByLabelText('Pack instruction reference'), {
    target: { value: 'Synthetic pack instruction' },
  });
  fireEvent.change(screen.getByLabelText('Pack recipient'), { target: { value: 'Synthetic recipient' } });
  fireEvent.click(screen.getByRole('button', { name: 'Download (company pack)' }));
  await waitFor(() => expect(createObjectURL).toHaveBeenCalledWith(zip));
  expect(api.post).toHaveBeenCalledWith(
    pack,
    {
      appointment: OUTPUT_APPOINTMENT.uuid,
      instruction: 'Synthetic pack instruction',
      recipient: 'Synthetic recipient',
    },
    expect.objectContaining({ responseType: 'blob', ledovaSubmissionGuard: expect.any(Function) }),
  );
  api.post.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        release = () => resolve({ data: zip });
      }),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Download (company pack)' }));
  await waitFor(() => expect(release).toBeTypeOf('function'));
  await act(async () => {
    await client
      .fetchQuery({
        queryKey: USER_PREFERENCES_QUERY_KEY,
        queryFn: async () => {
          throw new Error('Current preferences refused');
        },
        retry: false,
      })
      .catch(() => {});
  });
  await act(async () => release!());
  await screen.findByRole('alert');
  expect(createObjectURL).toHaveBeenCalledTimes(2);
  cleanupAndClear(client);
  vi.unstubAllGlobals();
  prepareCompanyClient(client);
  let refusedHistory = false;
  let refusedMore = true;
  let refusedClasses = false;
  const otherEntry = {
    ...OUTPUT_ENTRY,
    uuid: '55555555-5555-4555-8555-555555555555',
    sequence: 2,
    changes: [{ member: '66666666-6666-4666-8666-666666666666', name: 'Other shareholder', shares: '20' }],
  };
  const olderEntry = {
    ...otherEntry,
    uuid: '77777777-7777-4777-8777-777777777777',
    sequence: 3,
    changes: [{ member: '88888888-8888-4888-8888-888888888888', name: 'Earlier shareholder', shares: '30' }],
  };
  const page = (results: unknown[], next: string | null = null) => ({ data: { results, next, count: results.length } });
  api.get.mockImplementation(async (url, config) => {
    if (url === COMPANY_ENDPOINTS.BASE)
      return page([companyRecord({ uuid: MEMBER_RECORD.company.uuid, isOwner: false })]);
    if (url === '/api/v1/company-authority/appointments/') return page([OUTPUT_APPOINTMENT]);
    if (url === COMPANY_TOKEN_ENDPOINTS.REGISTER) {
      if (refusedClasses) throw new Error('Synthetic class access refusal');
      return page([
        { ...OUTPUT_REGISTER.token, companyUuid: MEMBER_RECORD.company.uuid, companyName: MEMBER_RECORD.company.name },
        {
          uuid: 'other-class',
          name: 'Preference',
          symbol: 'PRF',
          companyUuid: MEMBER_RECORD.company.uuid,
          companyName: MEMBER_RECORD.company.name,
        },
      ]);
    }
    if (url === COMPANY_TOKEN_ENDPOINTS.HOLDERS(OUTPUT_REGISTER.token.uuid)) return { data: OUTPUT_REGISTER };
    if (url === certificate) return { data: OUTPUT_PREVIEW };
    if (url === COMPANY_TOKEN_ENDPOINTS.REGISTER_ENTRIES(OUTPUT_REGISTER.token.uuid)) {
      if (refusedHistory || (config.params.page === 2 && refusedMore)) throw new Error('Synthetic history refusal');
      const selected = [OUTPUT_ENTRY, otherEntry, olderEntry].filter((entry) => {
        const status = entry.correctedBy ? 'reversed' : 'can_prepare';
        return (
          (!config.params.search ||
            entry.changes.some((change) =>
              (change.name ?? '').toLowerCase().includes(config.params.search.toLowerCase()),
            )) &&
          (!config.params.certificate_status ||
            config.params.certificate_status === 'all' ||
            config.params.certificate_status === status)
        );
      });
      const start = (config.params.page - 1) * 2;
      return {
        data: {
          results: selected.slice(start, start + 2),
          count: selected.length,
          next: start + 2 < selected.length ? 'https://example.invalid/entries?page=2' : null,
        },
      };
    }
    if (url === COMPANY_TOKEN_ENDPOINTS.MEMBER_RECORDS) return page([MEMBER_RECORD]);
    if (url === COMPANY_TOKEN_ENDPOINTS.MEMBER_RECORD(MEMBER_RECORD.uuid)) return { data: MEMBER_RECORD };
    if (url === COMPANY_TOKEN_ENDPOINTS.MEMBER_ENTRIES(MEMBER_RECORD.uuid))
      return { data: { entries: [MEMBER_ENTRY] } };
    throw new Error(`Unexpected certificate read ${url}`);
  });
  const company = {
    uuid: MEMBER_RECORD.company.uuid,
    name: MEMBER_RECORD.company.name,
    memberUuids: [MEMBER_RECORD.uuid],
    canReadRegister: true,
    canManage: true,
    isOwner: false,
  };
  const context: CompanyContextValue = {
    company,
    companyUuid: company.uuid,
    companyPath: (path) => path,
    selectCompany: () => false,
    openDashboard: () => false,
    directory: {
      owner: { userUuid: 'profile-one', ownerAccountUuid: 'account-one' },
      companies: [company],
      members: [MEMBER_RECORD],
      isLoading: false,
      isRefreshing: false,
      hasError: false,
      retry: async () => {},
    },
  };
  let setContext: (value: CompanyContextValue) => void = () => {};
  function CertificatePage() {
    const [current, update] = useState(context);
    const directory = useOwnershipCompanies();
    setContext = update;
    return (
      <MemberRecordsProvider>
        <CompanyContext.Provider
          value={{
            ...current,
            directory: {
              ...current.directory,
              isRefreshing: current.directory.isRefreshing || directory.isRefreshing,
            },
          }}
        >
          <CertificatesPage />
        </CompanyContext.Provider>
      </MemberRecordsProvider>
    );
  }
  renderCompanyPage(client, <CertificatePage />, 'Certificates', {
    path: DESTINATIONS.certificates.path,
    entry: `${DESTINATIONS.certificates.path}?company=${company.uuid}`,
  });
  const classPicker = await screen.findByRole('combobox', { name: 'Share class' });
  expect((classPicker as HTMLSelectElement).value).toBe('');
  expect(screen.queryByRole('list', { name: 'Certificate records' })).toBeNull();
  expect(api.get.mock.calls.some(([url]) => url === COMPANY_TOKEN_ENDPOINTS.HOLDERS(OUTPUT_REGISTER.token.uuid))).toBe(
    false,
  );
  fireEvent.change(classPicker, { target: { value: OUTPUT_REGISTER.token.uuid } });
  let records = await screen.findByRole('list', { name: 'Certificate records' });
  await waitFor(() => expect(within(records).getAllByRole('listitem')).toHaveLength(2));
  expect(within(records).queryByText('You')).toBeNull();
  expect(within(records).getAllByText(MEMBER_RECORD.name)).toHaveLength(1);
  expect(within(records).getByText('Other shareholder')).toBeTruthy();
  expect(within(records).getAllByRole('button', { name: /^Prepare \(certificate for/ })).toHaveLength(2);
  expect(within(records).queryByText('Can prepare')).toBeNull();
  expect(within(records).queryByText('Earlier shareholder')).toBeNull();
  expect((classPicker as HTMLSelectElement).value).toBe(OUTPUT_REGISTER.token.uuid);
  fireEvent.click(screen.getByRole('button', { name: /^Filters/ }));
  fireEvent.change(screen.getByRole('searchbox', { name: 'Shareholder' }), { target: { value: 'Earlier' } });
  fireEvent.change(screen.getByRole('combobox', { name: 'Certificate status' }), { target: { value: 'can_prepare' } });
  fireEvent.keyDown(screen.getByRole('searchbox', { name: 'Shareholder' }), { key: 'Escape' });
  expect(screen.queryByRole('searchbox', { name: 'Shareholder' })).toBeNull();
  expect(within(records).queryByText('Earlier shareholder')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /^Filters/ }));
  expect((screen.getByRole('searchbox', { name: 'Shareholder' }) as HTMLInputElement).value).toBe('Earlier');
  await act(async () => setContext({ ...context, directory: { ...context.directory, isRefreshing: true } }));
  expect(screen.queryByRole('searchbox', { name: 'Shareholder' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Filters' })).toBeNull();
  expect(screen.queryByText('Other shareholder')).toBeNull();
  expect(screen.queryByRole('button', { name: /Prepare \(certificate for/ })).toBeNull();
  await act(async () =>
    setContext({ ...context, company: undefined, directory: { ...context.directory, hasError: true } }),
  );
  await screen.findByText('Your company access could not be confirmed.');
  expect(screen.queryByRole('button', { name: 'Filters' })).toBeNull();
  expect(screen.queryByText('Other shareholder')).toBeNull();
  await act(async () => setContext(context));
  records = await screen.findByRole('list', { name: 'Certificate records' });
  fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
  expect((screen.getByRole('searchbox', { name: 'Shareholder' }) as HTMLInputElement).value).toBe('Earlier');
  expect((screen.getByRole('combobox', { name: 'Certificate status' }) as HTMLSelectElement).value).toBe('can_prepare');
  await act(async () => {
    void client.fetchQuery({
      queryKey: AUTH_QUERY_KEY,
      queryFn: () =>
        new Promise((resolve) => {
          release = () => resolve({ data: { valid: true } });
        }),
    });
  });
  expect(screen.queryByRole('button', { name: 'Filters' })).toBeNull();
  expect(screen.queryByText('Other shareholder')).toBeNull();
  await act(async () => release!());
  records = await screen.findByRole('list', { name: 'Certificate records' });
  fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
  expect((screen.getByRole('searchbox', { name: 'Shareholder' }) as HTMLInputElement).value).toBe('Earlier');
  const companyRead = client.getQueryCache().find({
    queryKey: ownershipCompaniesKey({ userUuid: 'profile-one', ownerAccountUuid: 'account-one' }),
    exact: true,
  })!;
  await act(async () => companyRead.setState({ fetchStatus: 'paused' }));
  await waitFor(() => {
    expect(screen.queryByRole('button', { name: 'Filters' })).toBeNull();
    expect(screen.queryByText('Other shareholder')).toBeNull();
  });
  await act(async () => companyRead.setState({ fetchStatus: 'idle' }));
  records = await screen.findByRole('list', { name: 'Certificate records' });
  fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
  expect((screen.getByRole('searchbox', { name: 'Shareholder' }) as HTMLInputElement).value).toBe('Earlier');
  const classRead = client.getQueryCache().find({
    queryKey: registerClassesKey({ userUuid: 'profile-one', ownerAccountUuid: 'account-one' }),
    exact: true,
  })!;
  await act(async () => classRead.setState({ fetchStatus: 'paused' }));
  await waitFor(() => {
    expect(screen.queryByRole('button', { name: 'Filters' })).toBeNull();
    expect(screen.queryByText('Other shareholder')).toBeNull();
  });
  await act(async () => classRead.setState({ fetchStatus: 'idle' }));
  records = await screen.findByRole('list', { name: 'Certificate records' });
  fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
  expect((screen.getByRole('searchbox', { name: 'Shareholder' }) as HTMLInputElement).value).toBe('Earlier');
  refusedClasses = true;
  await act(async () =>
    client.refetchQueries({
      queryKey: registerClassesKey({ userUuid: 'profile-one', ownerAccountUuid: 'account-one' }),
      exact: true,
    }),
  );
  await screen.findByText('Certificate records could not be loaded.');
  expect(screen.queryByRole('button', { name: 'Filters' })).toBeNull();
  expect(screen.queryByText('Other shareholder')).toBeNull();
  refusedClasses = false;
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  records = await screen.findByRole('list', { name: 'Certificate records' });
  fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
  expect((screen.getByRole('searchbox', { name: 'Shareholder' }) as HTMLInputElement).value).toBe('Earlier');
  fireEvent.click(screen.getByRole('button', { name: 'Apply (certificate filters)' }));
  records = await screen.findByRole('list', { name: 'Certificate records' });
  await within(records).findByText('Earlier shareholder');
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Filters' }));
  expect(within(records).queryByText(MEMBER_RECORD.name)).toBeNull();
  expect(within(records).queryByText('Other shareholder')).toBeNull();
  expect(api.get).toHaveBeenCalledWith(
    COMPANY_TOKEN_ENDPOINTS.REGISTER_ENTRIES(OUTPUT_REGISTER.token.uuid),
    expect.objectContaining({
      params: expect.objectContaining({
        search: 'Earlier',
        certificate_status: 'can_prepare',
        page: 1,
      }),
    }),
  );
  fireEvent.click(screen.getByRole('button', { name: /^Filters/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Clear (certificate filters)' }));
  records = await screen.findByRole('list', { name: 'Certificate records' });
  await within(records).findByText('Other shareholder');
  fireEvent.click(screen.getByRole('button', { name: /^Filters/ }));
  fireEvent.change(screen.getByRole('combobox', { name: 'Certificate status' }), { target: { value: 'reversed' } });
  fireEvent.click(screen.getByRole('button', { name: 'Apply (certificate filters)' }));
  expect((await screen.findByText('No certificate records match these filters.')).getAttribute('role')).toBe('status');
  expect(within(screen.getByRole('list', { name: 'Certificate records' })).queryByRole('listitem')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /^Filters/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Clear (certificate filters)' }));
  records = await screen.findByRole('list', { name: 'Certificate records' });
  await within(records).findByText('Other shareholder');
  expect(within(records).getAllByRole('button', { name: /Prepare \(certificate for/ })).toHaveLength(2);
  fireEvent.click(screen.getByRole('button', { name: `Prepare (certificate for ${entryContext(OUTPUT_ENTRY)})` }));
  expect((screen.getByRole('combobox', { name: 'Share class' }) as HTMLSelectElement).disabled).toBe(true);
  fireEvent.submit(screen.getByRole('form', { name: `Unsigned certificate for ${entryContext(OUTPUT_ENTRY)}` }));
  await screen.findByRole('button', { name: `Download (${certificateContext})` });
  await act(async () => setContext({ ...context, directory: { ...context.directory, isRefreshing: true } }));
  expect(screen.queryByRole('button', { name: `Download (${certificateContext})` })).toBeNull();
  await act(async () => setContext(context));
  records = await screen.findByRole('list', { name: 'Certificate records' });
  expect(screen.queryByRole('button', { name: `Download (${certificateContext})` })).toBeNull();
  expect(within(records).getAllByRole('button', { name: /Prepare \(certificate for/ })).toHaveLength(2);

  fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
  fireEvent.change(screen.getByRole('searchbox', { name: 'Shareholder' }), { target: { value: 'Old company draft' } });
  await act(async () => setContext({ ...context, company: undefined, companyUuid: 'other-company' }));
  expect(screen.queryByRole('button', { name: 'Filters' })).toBeNull();
  await act(async () => setContext(context));
  records = await screen.findByRole('list', { name: 'Certificate records' });
  fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
  expect((screen.getByRole('searchbox', { name: 'Shareholder' }) as HTMLInputElement).value).toBe('');
  fireEvent.change(screen.getByRole('searchbox', { name: 'Shareholder' }), { target: { value: 'Old access draft' } });
  await act(async () => setContext({ ...context, company: { ...company, canReadRegister: false } }));
  expect(screen.queryByText('Other shareholder')).toBeNull();
  await act(async () => setContext(context));
  records = await screen.findByRole('list', { name: 'Certificate records' });
  fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
  expect((screen.getByRole('searchbox', { name: 'Shareholder' }) as HTMLInputElement).value).toBe('');
  fireEvent.change(screen.getByRole('searchbox', { name: 'Shareholder' }), { target: { value: 'Old account draft' } });
  const preferences = client.getQueryData<{ data: UserPreferences }>(USER_PREFERENCES_QUERY_KEY)!;
  await act(async () =>
    client.setQueryData(USER_PREFERENCES_QUERY_KEY, {
      data: {
        ...preferences.data,
        userProfile: 'another-profile',
        userAccount: { ...preferences.data.userAccount!, uuid: 'another-account' },
      },
    }),
  );
  expect(screen.queryByRole('button', { name: 'Filters' })).toBeNull();
  expect(screen.queryByText('Other shareholder')).toBeNull();
  await act(async () => client.setQueryData(USER_PREFERENCES_QUERY_KEY, preferences));
  records = await screen.findByRole('list', { name: 'Certificate records' });
  fireEvent.click(screen.getByRole('button', { name: 'Filters' }));
  expect((screen.getByRole('searchbox', { name: 'Shareholder' }) as HTMLInputElement).value).toBe('');
  fireEvent.keyDown(screen.getByRole('searchbox', { name: 'Shareholder' }), { key: 'Escape' });
  fireEvent.click(screen.getByRole('button', { name: 'Load more (register entries)' }));
  await waitFor(() => expect(client.isFetching()).toBe(0));
  await screen.findByText('More register entries could not be loaded. The list is incomplete.');
  expect(within(records).getAllByRole('listitem')).toHaveLength(2);
  expect(
    within(records)
      .getAllByRole('button', { name: /Prepare \(certificate for/, hidden: true })
      .every((button) => (button as HTMLButtonElement).disabled),
  ).toBe(true);
  refusedMore = false;
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await waitFor(() =>
    expect(
      within(records)
        .getAllByRole('button', { name: /Prepare \(certificate for/, hidden: true })
        .every((button) => !(button as HTMLButtonElement).disabled),
    ).toBe(true),
  );
  refusedHistory = true;
  await act(async () => {
    await client.refetchQueries({
      queryKey: [
        ...registerKey({ userUuid: 'profile-one', ownerAccountUuid: 'account-one' }),
        'entries',
        OUTPUT_REGISTER.token.uuid,
      ],
      exact: false,
      type: 'active',
    });
  });
  await screen.findByText('Certificate records could not be loaded.');
  expect(screen.queryByText('Other shareholder')).toBeNull();
  expect(screen.queryByText(MEMBER_RECORD.name)).toBeNull();
});
