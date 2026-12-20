import { APPOINTMENTS, REGISTER, harbour, noCommands, page, shareholderRegisters } from '../../../testSupport/ledger';

import {
  COMPANY_TOKEN_ENDPOINTS,
  DESTINATIONS,
  REGISTER_COPY,
  HOLDER_TYPE_LABELS,
  formatShortDate,
} from '@ledova/shared';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Link } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import CompanyRegisterPage from '.';
import CompanyShareholderPage from './member';
import { APPOINTMENT as CURRENT_APPOINTMENT } from '../../../testSupport/company';
import { client, installLedgerHarness, readUrls, show } from '../../../testSupport/ledgerHarness';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() }));
vi.mock('@services/apiClient', () => ({ default: api }));
installLedgerHarness(api, <CompanyRegisterPage />);

it('reads every class page and groups exact holdings by member identity with search, filtering and paging', async () => {
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
  const { ordinary, preference } = shareholderRegisters();
  api.get.mockImplementation(async (url: string, config?: { params?: { page: number } }) => {
    if (url === REGISTER)
      return config?.params?.page === 2
        ? page([harbour('preference')])
        : page([harbour('ordinary')], 'https://example.test/tokens/register/?page=2');
    return noCommands(url) ?? { data: url.includes('preference') ? preference : ordinary };
  });
  show(
    'company',
    <>
      <CompanyRegisterPage />
      <Link to="/#awards">Open ESS</Link>
      <Link to="/">Open Ledger overview</Link>
    </>,
    'Register',
    { entry: '/#shareholders' },
  );
  const table = await screen.findByRole('table', { name: 'Company shareholders' });
  expect(api.get).toHaveBeenCalledWith(REGISTER, {
    params: { page: 1, ordering: 'created_at' },
    ledovaSubmissionGuard: expect.any(Function),
  });
  expect(api.get).toHaveBeenCalledWith(REGISTER, {
    params: { page: 2, ordering: 'created_at' },
    ledovaSubmissionGuard: expect.any(Function),
  });
  expect(screen.queryByRole('combobox', { name: 'Company' })).toBeNull();
  expect(screen.getByRole('heading', { level: 1, name: 'Shareholders' })).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'Current shareholders' })).toBeTruthy();
  expect(screen.getAllByRole('button', { name: 'Filters' })).toHaveLength(1);
  expect(screen.getByRole('button', { name: 'Filters' }).closest('header')).toBeTruthy();
  expect(screen.queryByRole('heading', { name: 'Member access' })).toBeNull();
  for (const name of ['Issue shares', 'Transfer shares', 'Corrections'])
    expect(screen.queryByRole('button', { name })).toBeNull();
  const formerSection = screen.getByRole('heading', { name: 'Former shareholders' }).closest('section')!;
  expect(within(formerSection).getByRole('heading', { name: /^Ordinary shares ·/ })).toBeTruthy();
  expect(within(formerSection).queryByRole('heading', { name: /^Preference shares ·/ })).toBeNull();
  fireEvent.click(
    within(formerSection).getByRole('button', { name: `Show ${REGISTER_COPY.FORMER_TITLE.toLowerCase()} (1)` }),
  );
  expect(within(formerSection).getByRole('link', { name: 'Details (Departed Shareholder)' }).getAttribute('href')).toBe(
    '/company/ledger/members/former-member-private?company=harbour',
  );
  expect(within(table).getAllByRole('row')).toHaveLength(11);
  const namesakes = within(table).getAllByRole('row', { name: /Example Member/ });
  expect(namesakes).toHaveLength(2);
  expect(within(namesakes[0]).getAllByText('9,007,199,254,740,993')).toHaveLength(2);
  expect(within(namesakes[0]).getByText('>99.99% of class')).toBeTruthy();
  expect(within(namesakes[0]).getByText('100.00% of class')).toBeTruthy();
  expect(within(namesakes[1]).getByText('1')).toBeTruthy();
  expect(within(namesakes[1]).getByText('<0.01% of class')).toBeTruthy();
  const compact = screen.getByRole('list', { name: 'Company shareholders' });
  expect(
    within(compact).getByRole('link', {
      name: /ORDINARY shares · >99\.99% of class, .*PREFERENCE shares · 100\.00% of class/,
    }),
  ).toBeTruthy();
  expect(
    within(compact).getByRole('link', {
      name: /Example Member .*1 ORDINARY share · <0.01% of class, Identity needs review/,
    }),
  ).toBeTruthy();
  expect(within(namesakes[1]).getByText('No PREFERENCE holding')).toBeTruthy();
  expect(within(namesakes[1]).getByText('Identity needs review')).toBeTruthy();
  expect(screen.getByText(/1 shareholder needs identity review/)).toBeTruthy();
  expect(screen.getByText('1–10 of 26 people')).toBeTruthy();
  expect(within(table).queryByText('Zed Member24')).toBeNull();

  for (const [row, member] of [
    [namesakes[0], 'member-one'],
    [namesakes[1], 'member-two'],
  ] as const)
    expect(within(row).getByRole('link', { name: 'Details (Example Member)' }).getAttribute('href')).toBe(
      `/company/ledger/members/${member}?company=harbour`,
    );

  const pages = screen.getByRole('navigation', { name: 'Shareholder pages' });
  expect(
    within(pages)
      .getByRole('button', { name: /^Previous/ })
      .matches(':disabled'),
  ).toBe(true);
  fireEvent.click(within(pages).getByRole('button', { name: /^Next/ }));
  expect(screen.getByText('11–20 of 26 people')).toBeTruthy();
  fireEvent.click(within(pages).getByRole('button', { name: /^Next/ }));
  expect(within(table).getByText('Zed Member24')).toBeTruthy();
  expect(within(table).queryByText('Example Member')).toBeNull();
  expect(screen.getByText('21–26 of 26 people')).toBeTruthy();
  expect(within(pages).getByRole('button', { name: /^Next/ }).matches(':disabled')).toBe(true);

  const openFilters = () => {
    const toggle = screen.getByRole('button', { name: 'Filters' });
    if (toggle.getAttribute('aria-expanded') === 'false') fireEvent.click(toggle);
  };
  const searchPeople = (value: string) => {
    openFilters();
    fireEvent.change(screen.getByLabelText('Search people'), { target: { value } });
  };
  const filterClass = (value: string) => {
    openFilters();
    fireEvent.change(screen.getByLabelText('Share class'), { target: { value } });
  };
  searchPeople(' eXaMpLe MeMbEr ');
  expect(await screen.findByText('1–2 of 2 people')).toBeTruthy();
  expect(screen.getByText('2 people match your search.')).toBeTruthy();
  expect(within(table).getAllByRole('row', { name: /Example Member/ })).toHaveLength(2);
  filterClass('preference');
  expect(within(table).getAllByRole('row', { name: /Example Member/ })).toHaveLength(1);
  expect(within(table).getAllByText('9,007,199,254,740,993')).toHaveLength(1);
  expect(within(table).queryByText('<0.01% of class')).toBeNull();
  expect(within(compact).getByRole('link', { name: /PREFERENCE shares/ }).textContent).not.toContain('ORDINARY');
  expect(screen.getByText('1–1 of 1 person')).toBeTruthy();
  expect(screen.getByText(/1 shareholder needs identity review/)).toBeTruthy();
  filterClass('ordinary');
  expect(within(table).getAllByRole('row', { name: /Example Member/ })).toHaveLength(2);
  filterClass('');
  searchPeople(' preference member NAME ');
  expect(await screen.findByText('1–1 of 1 person')).toBeTruthy();
  expect(within(table).getAllByRole('row', { name: /Example Member/ })).toHaveLength(1);
  expect(within(table).getAllByText('9,007,199,254,740,993')).toHaveLength(2);
  filterClass('preference');
  expect(within(table).getAllByRole('row', { name: /Example Member/ })).toHaveLength(1);
  expect(within(table).getAllByText('9,007,199,254,740,993')).toHaveLength(1);
  searchPeople('No such shareholder');
  expect(await screen.findByText('No people match your search.')).toBeTruthy();
  fireEvent.keyDown(screen.getByLabelText('Search people'), { key: 'Escape' });
  expect(screen.getByText('No people match these filters.')).toBeTruthy();
  expect(screen.queryByRole('table', { name: 'Company shareholders' })).toBeNull();
  filterClass('');
  searchPeople('');
  expect(await screen.findByText('1–10 of 26 people')).toBeTruthy();
  expect(within(screen.getByRole('table', { name: 'Company shareholders' })).getAllByRole('row')).toHaveLength(11);
  expect(api.post).not.toHaveBeenCalled();
  expect(readUrls()).toContain(COMPANY_TOKEN_ENDPOINTS.HOLDERS('ordinary'));
  expect(readUrls()).toContain(COMPANY_TOKEN_ENDPOINTS.HOLDERS('preference'));
  expect(readUrls()).not.toContain(COMPANY_TOKEN_ENDPOINTS.BASE);

  fireEvent.keyDown(screen.getByLabelText('Search people'), { key: 'Escape' });
  fireEvent.click(screen.getByRole('link', { name: 'Open ESS' }));
  await screen.findByRole('heading', { name: 'Employee share scheme', level: 1 });
  expect(screen.getAllByRole('button', { name: 'Filters' })).toHaveLength(1);
  expect(screen.getByRole('button', { name: 'Filters' }).closest('header')).toBeTruthy();
  expect(screen.queryByLabelText('Search people')).toBeNull();
  fireEvent.click(screen.getByRole('link', { name: 'Open Ledger overview' }));
  await screen.findByRole('heading', { name: 'Ledger', level: 1 });
  expect(screen.queryByRole('button', { name: 'Filters' })).toBeNull();
});

it("shows a register reader a member's private particulars and holdings, hides them after the appointment is revoked, and offers no edits", async () => {
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
  const { ordinary, preference } = shareholderRegisters();
  let pauseMemberHolders = false;
  let releaseMemberHolders!: () => void;
  let revoked = false;
  const empty = { data: { results: [], count: 0, next: null, previous: null } };
  const reader = { ...CURRENT_APPOINTMENT, company: 'harbour', capabilities: ['read_register'] };
  api.get.mockReset().mockImplementation(async (url: string, config?: { params?: Record<string, unknown> }) => {
    if (url === REGISTER)
      return config?.params?.page === 2
        ? page([harbour('preference')])
        : page([harbour('ordinary')], 'https://example.test/tokens/register/?page=2');
    if (url === COMPANY_TOKEN_ENDPOINTS.HOLDERS('ordinary'))
      return pauseMemberHolders
        ? new Promise((resolve) => {
            releaseMemberHolders = () => resolve({ data: ordinary });
          })
        : { data: ordinary };
    if (url === COMPANY_TOKEN_ENDPOINTS.HOLDERS('preference')) return { data: preference };
    if (url === COMPANY_TOKEN_ENDPOINTS.REGISTER_MEMBERS('ordinary'))
      return {
        data: {
          members: [
            {
              member: 'member-one',
              name: 'Example Member',
              residentialAddress: '1 Example Street, Sydney NSW 2000',
              currentShares: '9007199254740993',
              enteredOn: '2026-09-01',
              lastCeasedOn: null,
              particularsRetained: true,
            },
          ],
          awardRecipients: [],
        },
      };
    if (url === COMPANY_TOKEN_ENDPOINTS.REGISTER_ENTRIES('ordinary') && config?.params?.member === 'member-one')
      return {
        data: {
          results: [
            {
              uuid: 'entry-one',
              sequence: 1,
              kind: 'issue',
              effectiveOn: '2026-09-01',
              companyEventOn: '2026-09-01',
              recordedAt: '2026-09-01T00:00:00Z',
              changes: [{ member: 'member-one', name: 'Example Member', shares: '9007199254740993' }],
              corrects: null,
              correctedBy: null,
              deletable: false,
            },
          ],
          count: 1,
          next: null,
          previous: null,
        },
      };
    if (url === APPOINTMENTS)
      return revoked ? empty : { data: { results: [reader], count: 1, next: null, previous: null } };
    if (url === COMPANY_TOKEN_ENDPOINTS.REGISTER_AWARDS || url.endsWith('/register/entries/')) return empty;
    throw new Error(`Unexpected read ${url}`);
  });
  show('company', <CompanyShareholderPage />, 'Shareholder', {
    entry: '/company/ledger/members/member-one?company=harbour',
    path: DESTINATIONS.companyShareholder.path,
  });
  expect(await screen.findByRole('heading', { level: 1, name: 'Example Member' })).toBeTruthy();
  expect(await screen.findByText('1 Example Street, Sydney NSW 2000')).toBeTruthy();
  for (const [name, date, percentage] of [
    [/^Ordinary shares ·/, '2026-09-01', '>99.99%'],
    [/^Preference shares ·/, '2026-09-03', '100.00%'],
  ] as const) {
    const holding = screen.getByRole('heading', { name }).closest('li')!;
    expect(within(holding).getByText('9,007,199,254,740,993 shares')).toBeTruthy();
    expect(
      within(holding).getByText(
        `${percentage} of class · ${HOLDER_TYPE_LABELS.member} · added ${formatShortDate(date)}`,
      ),
    ).toBeTruthy();
  }
  expect(screen.getByText('Name for this class: Preference Member Name')).toBeTruthy();
  expect(await screen.findByText('+9,007,199,254,740,993 shares')).toBeTruthy();
  for (const token of ['ordinary', 'preference'])
    expect(api.get).toHaveBeenCalledWith(
      COMPANY_TOKEN_ENDPOINTS.REGISTER_ENTRIES(token),
      expect.objectContaining({ params: { member: 'member-one', page: 1 } }),
    );
  expect(screen.queryByRole('link', { name: 'Edit (particulars)' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Change holdings' })).toBeNull();
  expect(screen.queryByRole('heading', { name: 'Employee awards' })).toBeNull();
  pauseMemberHolders = true;
  let refreshingMember!: Promise<void>;
  act(() => {
    refreshingMember = client.refetchQueries({ predicate: ({ queryKey }) => queryKey.includes('holders') });
  });
  await waitFor(() => expect(releaseMemberHolders).toBeTypeOf('function'));
  expect(screen.queryByText('1 Example Street, Sydney NSW 2000')).toBeNull();
  expect(screen.queryByRole('heading', { name: 'Example Member' })).toBeNull();
  await act(async () => {
    releaseMemberHolders();
    await refreshingMember;
  });
  expect(await screen.findByText('1 Example Street, Sydney NSW 2000')).toBeTruthy();
  revoked = true;
  await act(async () => {
    await client.refetchQueries({ queryKey: ['company-appointments'] });
  });
  await waitFor(() => expect(screen.queryByText('1 Example Street, Sydney NSW 2000')).toBeNull());
  expect(screen.queryByText('+9,007,199,254,740,993 shares')).toBeNull();
  expect(screen.getAllByText(/current company register appointment/)).toHaveLength(2);
  expect(screen.getByRole('heading', { level: 1, name: 'Example Member' })).toBeTruthy();
  expect(api.post).not.toHaveBeenCalled();
});
