import { APPOINTMENTS, REGISTER, noCommands, page } from '../../../testSupport/ledger';

import {
  COMPANY_TOKEN_ENDPOINTS,
  COMPANY_ENDPOINTS,
  USER_PREFERENCES_QUERY_KEY,
  type RegisterTransferMember,
} from '@ledova/shared';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Link } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import CompanyRegisterPage from '.';
import { APPOINTMENT as CURRENT_APPOINTMENT } from '../../../testSupport/company';
import { companyRecord, companyPreferences } from '../../../testSupport/company';
import { client, installLedgerHarness, show } from '../../../testSupport/ledgerHarness';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() }));
vi.mock('@services/apiClient', () => ({ default: api }));
installLedgerHarness(api, <CompanyRegisterPage />);

it('adds a person without shares, recovering a lost save reply without a second person', async () => {
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
  const personCompany = companyRecord({ uuid: 'harbour' });
  const personAppointment = { ...CURRENT_APPOINTMENT, company: 'harbour', capabilities: ['prepare'] };
  let savedPerson: RegisterTransferMember | undefined;
  let lostPersonReply = true;
  api.get.mockImplementation(async (url: string) => {
    if (url === REGISTER) return page([]);
    if (url === COMPANY_ENDPOINTS.BASE)
      return { data: { results: [personCompany], count: 1, next: null, previous: null } };
    if (url === APPOINTMENTS) return { data: { results: [personAppointment], count: 1, next: null, previous: null } };
    if (url === COMPANY_TOKEN_ENDPOINTS.REGISTER_PEOPLE)
      return { data: { company: 'harbour', members: savedPerson ? [savedPerson] : [] } };
    return noCommands(url) ?? page([]);
  });
  api.post.mockImplementation(async (url, request) => {
    expect(url).toBe(COMPANY_TOKEN_ENDPOINTS.REGISTER_PEOPLE);
    savedPerson = {
      member: request.member,
      name: request.name,
      residentialAddress: request.residentialAddress,
      currentShares: '0',
      enteredOn: null,
      lastCeasedOn: null,
      particularsRetained: true,
      onRegister: false,
      hasAwards: false,
    };
    if (lostPersonReply) {
      lostPersonReply = false;
      throw new Error('Synthetic lost person response');
    }
    return {
      data: {
        uuid: request.operationId,
        company: request.company,
        member: request.member,
        name: request.name,
        residentialAddress: request.residentialAddress,
        preparingAppointment: request.appointment,
        submittedBy: 1,
        createdAt: '2026-10-22T00:00:00Z',
      },
    };
  });
  show(
    'company',
    <>
      <CompanyRegisterPage />
      <Link to="/#awards">Open ESS during recovery</Link>
      <Link to="/#shareholders">Return to people recovery</Link>
    </>,
    'Shareholders',
    { entry: '/#shareholders' },
  );
  const addPerson = await screen.findByRole('button', { name: 'Add (shareholder)' });
  expect(addPerson.closest('section')).toBeNull();
  await waitFor(() => expect(addPerson.matches(':disabled')).toBe(false));
  fireEvent.click(addPerson);
  expect(screen.getByRole('link', { name: 'Add share class' }).getAttribute('href')).toBe(
    '/company/ledger/setup?company=harbour',
  );
  expect(screen.queryByRole('button', { name: 'Issue new shares' })).toBeNull();
  expect(screen.getByRole('heading', { name: 'Source of shares' })).toBe(document.activeElement);
  fireEvent.click(screen.getByRole('button', { name: 'Add person without shares' }));
  const personForm = () => within(screen.getByRole('form', { name: 'Add person' }));
  fireEvent.click(personForm().getByRole('button', { name: 'Add (person)' }));
  expect(api.post).not.toHaveBeenCalled();
  fireEvent.change(personForm().getByLabelText('Name'), { target: { value: 'Taylor Demo' } });
  fireEvent.change(personForm().getByLabelText('Residential address'), {
    target: { value: '3 Fictional Lane, Sydney NSW 2000' },
  });
  const personName = personForm().getByLabelText('Name') as HTMLInputElement;
  let releasePreferences!: () => void;
  let recheckingPreferences!: Promise<unknown>;
  await act(async () => {
    recheckingPreferences = client.fetchQuery({
      queryKey: USER_PREFERENCES_QUERY_KEY,
      queryFn: () =>
        new Promise((resolve) => {
          releasePreferences = () => resolve({ data: companyPreferences() });
        }),
      staleTime: 0,
    });
  });
  await waitFor(() => expect(screen.queryByRole('form', { name: 'Add person' })).toBeNull());
  expect(api.post).not.toHaveBeenCalled();
  await act(async () => {
    releasePreferences();
    await recheckingPreferences;
  });
  expect(personName.isConnected).toBe(true);
  await screen.findByRole('form', { name: 'Add person' });
  expect(personForm().getByLabelText('Name')).toBe(personName);
  expect(personName.value).toBe('Taylor Demo');
  expect((personForm().getByLabelText('Residential address') as HTMLTextAreaElement).value).toBe(
    '3 Fictional Lane, Sydney NSW 2000',
  );
  fireEvent.click(personForm().getByRole('button', { name: 'Add (person)' }));
  await personForm().findByRole('alert');
  expect(personForm().getByLabelText('Name').matches(':disabled')).toBe(true);
  expect(personForm().getByRole('button', { name: 'Cancel' }).matches(':disabled')).toBe(true);
  fireEvent.click(screen.getByRole('link', { name: 'Open ESS during recovery' }));
  expect(screen.queryByRole('form', { name: 'Add person' })).toBeNull();
  fireEvent.click(screen.getByRole('link', { name: 'Return to people recovery' }));
  expect(await screen.findByRole('button', { name: 'Retry original save (person)' })).toBeTruthy();
  fireEvent.click(personForm().getByRole('button', { name: 'Retry original save (person)' }));
  expect(await screen.findByText('Taylor Demo added. No shares assigned.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Back (to shareholders)' }));
  const personRequests = api.post.mock.calls.filter(([url]) => url === COMPANY_TOKEN_ENDPOINTS.REGISTER_PEOPLE);
  expect(personRequests).toHaveLength(2);
  expect(personRequests[1][1]).toEqual(personRequests[0][1]);
  expect(screen.getByRole('heading', { name: 'People without shares' })).toBeTruthy();
  expect(screen.queryByRole('table', { name: 'Company shareholders' })).toBeNull();
  expect(screen.getByText('No current shareholders yet.')).toBeTruthy();
  expect(screen.queryByText('Award recipient without shares')).toBeNull();
  expect(await screen.findByText('3 Fictional Lane, Sydney NSW 2000')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Add shares (Taylor Demo)' }));
  expect(screen.queryByRole('button', { name: 'Add person without shares' })).toBeNull();
  expect(screen.getByRole('link', { name: 'Add share class' })).toBeTruthy();
});
