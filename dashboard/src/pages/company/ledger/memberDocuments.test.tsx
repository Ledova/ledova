import { APPOINTMENTS } from '../../../testSupport/ledger';

import {
  COMPANY_TOKEN_ENDPOINTS,
  type OwnCompanyAppointment,
  type RegisterMemberDocument,
  type RegisterMemberDocumentRequest,
} from '@ledova/shared';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import CompanyRegisterPage from '.';
import { MemberDocuments } from './member/MemberDocuments';
import { APPOINTMENT as CURRENT_APPOINTMENT } from '../../../testSupport/company';
import { choose, renderCompanyPage } from '../../../testSupport/company';
import { client, installLedgerHarness } from '../../../testSupport/ledgerHarness';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() }));
vi.mock('@services/apiClient', () => ({ default: api }));
installLedgerHarness(api, <CompanyRegisterPage />);

it("files a shareholder's documents only for the chosen holder and class, recovering an uncertain save", async () => {
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
  const documentCompany = crypto.randomUUID();
  const documentMember = crypto.randomUUID();
  const documentToken = crypto.randomUUID();
  const firstToken = crypto.randomUUID();
  const lastToken = crypto.randomUUID();
  let documentAppointment: OwnCompanyAppointment = {
    ...CURRENT_APPOINTMENT,
    company: documentCompany,
    uuid: crypto.randomUUID(),
    capabilities: ['prepare'],
  };
  const documentRows: RegisterMemberDocument[] = [];
  let fileGuard = () => {};
  let readDocuments = true;
  const pdf = new File(['%PDF-1.4 agreement'], 'subscription.pdf', { type: 'application/pdf' });
  const uploadedEvidence = crypto.randomUUID();
  api.get.mockImplementation(async (url: string, config) => {
    if (url === APPOINTMENTS)
      return {
        data: {
          results: readDocuments ? [documentAppointment] : [],
          count: readDocuments ? 1 : 0,
          next: null,
          previous: null,
        },
      };
    if (url === COMPANY_TOKEN_ENDPOINTS.REGISTER_MEMBER_DOCUMENTS) {
      const rows = config.params.idempotency_key
        ? documentRows.filter((row) => row.idempotencyKey === config.params.idempotency_key)
        : documentRows;
      return { data: { results: [...rows], count: rows.length, next: null, previous: null } };
    }
    if (url === COMPANY_TOKEN_ENDPOINTS.REGISTER_MEMBER_DOCUMENT_FILE(documentRows[0]?.uuid ?? '')) {
      fileGuard = config.ledovaSubmissionGuard;
      fileGuard();
      return { data: new Blob(['%PDF-1.4 agreement'], { type: 'application/pdf' }) };
    }
    throw new Error(`Unexpected document read ${url}`);
  });
  api.post.mockImplementation(async (url: string, body) => {
    if (url === COMPANY_TOKEN_ENDPOINTS.REGISTER_EVIDENCE) {
      return {
        data: {
          uuid: uploadedEvidence,
          company: documentCompany,
          appointment: documentAppointment.uuid,
          idempotencyKey: body.get('idempotency_key'),
          kind: 'supporting',
          fileSize: pdf.size,
          mimeType: pdf.type,
          originalFilename: pdf.name,
          providedBy: 'company',
          sha256: 'a'.repeat(64),
          createdAt: '2026-10-21T00:00:00Z',
        },
      };
    }
    if (url === COMPANY_TOKEN_ENDPOINTS.REGISTER_MEMBER_DOCUMENTS) {
      const request = body as RegisterMemberDocumentRequest;
      documentRows.push({
        uuid: crypto.randomUUID(),
        company: request.companyId,
        member: request.member,
        token: request.token,
        sourceImport: null,
        evidence: request.evidence,
        category: request.category,
        snapshot: {
          providedBy: 'company',
          evidence: request.evidence,
          company: request.companyId,
          documentType: 'supporting',
          name: pdf.name,
          fileSize: pdf.size,
          mimeType: pdf.type,
          sha256: 'a'.repeat(64),
        },
        appointment: request.appointment,
        idempotencyKey: request.idempotencyKey,
        createdAt: '2026-10-21T00:00:00Z',
      });
      throw new Error('Interrupted document receipt');
    }
    throw new Error(`Unexpected document write ${url}`);
  });
  renderCompanyPage(
    client,
    <MemberDocuments
      owner={{ userUuid: 'profile-one', ownerAccountUuid: 'account-one' }}
      guard={() => {}}
      company={documentCompany}
      member={documentMember}
      sourceReady
      holdings={[
        { member: documentMember, token: firstToken, label: 'Ordinary shares · ORD' },
        { member: documentMember, token: documentToken, label: 'Preference shares · PREF' },
        { member: documentMember, token: lastToken, label: 'Deferred shares · DEF' },
      ]}
    />,
    'Shareholder',
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Add (documents)' }));
  expect(api.get).toHaveBeenCalledWith(
    COMPANY_TOKEN_ENDPOINTS.REGISTER_MEMBER_DOCUMENTS,
    expect.objectContaining({
      params: expect.objectContaining({ company: documentCompany, member: documentMember }),
    }),
  );
  expect(
    api.get.mock.calls.find(([url]) => url === COMPANY_TOKEN_ENDPOINTS.REGISTER_MEMBER_DOCUMENTS)?.[1]?.params,
  ).not.toHaveProperty('token');
  expect(document.activeElement).toBe(screen.getByRole('form', { name: 'Add documents' }));
  await choose('Share class', 'Preference shares · PREF');
  fireEvent.change(within(screen.getByRole('group', { name: 'Document 1' })).getByLabelText('Category'), {
    target: { value: 'subscription_agreement' },
  });
  fireEvent.change(within(screen.getByRole('group', { name: 'Document 1' })).getByLabelText('File'), {
    target: { files: [pdf] },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save (documents)' }));
  const recoverDocument = await screen.findByRole('button', { name: 'Recover original save (documents)' });
  expect((screen.getByRole('button', { name: 'Cancel' }) as HTMLButtonElement).disabled).toBe(true);
  documentAppointment = { ...documentAppointment, capabilities: ['read_register'] };
  await act(async () => client.invalidateQueries({ queryKey: ['company-appointments'] }));
  fireEvent.click(recoverDocument);
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Recover original save (documents)' })).toBeNull());
  expect(screen.queryByRole('button', { name: 'Add (documents)' })).toBeNull();
  expect(screen.getByText('subscription.pdf')).toBeTruthy();
  expect(screen.getByText(/Subscription agreement/)).toBeTruthy();
  expect(api.post.mock.calls.filter(([url]) => url === COMPANY_TOKEN_ENDPOINTS.REGISTER_EVIDENCE)).toHaveLength(1);
  expect(api.post.mock.calls.filter(([url]) => url === COMPANY_TOKEN_ENDPOINTS.REGISTER_MEMBER_DOCUMENTS)).toEqual([
    [
      COMPANY_TOKEN_ENDPOINTS.REGISTER_MEMBER_DOCUMENTS,
      expect.objectContaining({ companyId: documentCompany, member: documentMember, token: documentToken }),
      expect.anything(),
    ],
  ]);
  expect(api.get).toHaveBeenCalledWith(
    COMPANY_TOKEN_ENDPOINTS.REGISTER_MEMBER_DOCUMENTS,
    expect.objectContaining({
      params: expect.objectContaining({
        company: documentCompany,
        member: documentMember,
        token: documentToken,
        idempotency_key: documentRows[0].idempotencyKey,
      }),
    }),
  );
  vi.stubGlobal('URL', { createObjectURL: vi.fn(() => 'blob:synthetic-document'), revokeObjectURL: vi.fn() });
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  fireEvent.click(await screen.findByRole('button', { name: 'Download (subscription.pdf)' }));
  await waitFor(() => expect(URL.createObjectURL).toHaveBeenCalledOnce());
  readDocuments = false;
  await act(async () => client.invalidateQueries({ queryKey: ['company-appointments'] }));
  await waitFor(() => expect(screen.queryByText('subscription.pdf')).toBeNull());
  expect(() => fileGuard()).toThrow(/Current company register access/);
  readDocuments = true;
  documentAppointment = { ...documentAppointment, capabilities: ['prepare'] };
  await act(async () => client.invalidateQueries({ queryKey: ['company-appointments'] }));
  const previousPost = api.post.getMockImplementation()!;
  api.post.mockImplementation((url: string, body, config) => {
    if (url === COMPANY_TOKEN_ENDPOINTS.REGISTER_MEMBER_DOCUMENTS)
      return Promise.reject({ response: { status: 400, data: { detail: 'Choose another document.' } } });
    return previousPost(url, body, config);
  });
  fireEvent.click(await screen.findByRole('button', { name: 'Add (documents)' }));
  expect(screen.getByRole('group', { name: 'Document 1' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Add document' }));
  fireEvent.click(screen.getByRole('button', { name: 'Remove (document 2)' }));
  fireEvent.change(within(screen.getByRole('group', { name: 'Document 1' })).getByLabelText('File'), {
    target: { files: [pdf] },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save (documents)' }));
  await screen.findByText('Choose another document.');
  await waitFor(() =>
    expect((screen.getByRole('button', { name: 'Cancel' }) as HTMLButtonElement).disabled).toBe(false),
  );
  expect(screen.queryByRole('button', { name: 'Recover original save (documents)' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(documentRows).toHaveLength(1);
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Add (documents)' }));
});
