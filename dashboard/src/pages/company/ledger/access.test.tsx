import {
  APPOINTMENTS,
  LedgerLocation,
  NO_REGISTER,
  PARTICULARS,
  PROFILES,
  REGISTER,
  harbour,
  inland,
  noCommands,
  page,
  register,
} from '../../../testSupport/ledger';

import {
  COMPANY_TOKEN_ENDPOINTS,
  COMPANY_ENDPOINTS,
  USER_PREFERENCES_QUERY_KEY,
  AUTH_QUERY_KEY,
  USER_PREFERENCES_ENDPOINTS,
  ownAppointmentsKey,
} from '@ledova/shared';
import SettingsPage from '@pages/settings';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Link } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import CompanyRegisterPage from '.';
import { CompanyContextProvider } from '@components/CompanyContextProvider';
import { LedgerNavigationProvider } from '@components/LedgerNavigationProvider';
import { companyPreferences, renderCompanyPage } from '../../../testSupport/company';
import { client, installLedgerHarness, readUrls, show } from '../../../testSupport/ledgerHarness';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() }));
vi.mock('@services/apiClient', () => ({ default: api }));
installLedgerHarness(api, <CompanyRegisterPage />);

it('shows an account without register access a calm empty state, reads no members and offers no entry', async () => {
  api.get.mockImplementation(async (url: string) => {
    if (
      [REGISTER, COMPANY_ENDPOINTS.BASE, APPOINTMENTS, PROFILES, COMPANY_TOKEN_ENDPOINTS.MEMBER_RECORDS].includes(url)
    )
      return page([]);
    throw new Error(`Unexpected read ${url}`);
  });
  show('investor');
  expect(await screen.findByText(NO_REGISTER)).toBeTruthy();
  expect(screen.queryByRole('combobox', { name: 'Company' })).toBeNull();
  expect(screen.queryByRole('button', { name: /shares/ })).toBeNull();
  cleanup();
  show('investor', <SettingsPage />, 'Settings', { entry: '/settings', path: '/settings' });
  expect(await screen.findByRole('heading', { level: 1, name: 'Profile' })).toBeTruthy();
  expect(await screen.findByRole('heading', { name: 'Personal information' })).toBeTruthy();
  await waitFor(() => expect(client.isFetching()).toBe(0));
  expect(readUrls().sort()).toEqual([REGISTER, APPOINTMENTS, PROFILES].sort());
  expect(screen.queryByRole('button', { name: 'Ledger' })).toBeNull();
  cleanup();
  let finishAccessRead!: (response: ReturnType<typeof page>) => void;
  api.get.mockImplementation((url: string) =>
    url === APPOINTMENTS
      ? new Promise((resolve) => {
          finishAccessRead = resolve;
        })
      : Promise.resolve(page([])),
  );
  let accessRead!: Promise<void>;
  await act(async () => {
    accessRead = client.refetchQueries({
      queryKey: ownAppointmentsKey({ userUuid: 'profile-one', ownerAccountUuid: 'account-one' }),
      type: 'all',
    });
  });
  show(
    'investor',
    <LedgerNavigationProvider>
      <CompanyContextProvider>
        <CompanyRegisterPage />
      </CompanyContextProvider>
    </LedgerNavigationProvider>,
    'Member access',
    { entry: '/?company=harbour#member-access' },
  );
  expect(await screen.findByText('Loading the register…')).toBeTruthy();
  expect(screen.queryByText(/The selected company is unavailable/)).toBeNull();
  await act(async () => {
    finishAccessRead(page([]));
    await accessRead;
  });
  expect(await screen.findByText(/The selected company is unavailable/)).toBeTruthy();
});

it('retries a failed company access read on Profile without writing anything', async () => {
  client.setQueryData(AUTH_QUERY_KEY, { data: { valid: true } });
  let preferencesUnavailable = true;
  api.get.mockImplementation(async (url: string) => {
    if (url === USER_PREFERENCES_ENDPOINTS.BASE) {
      if (preferencesUnavailable) throw new Error('The preferences read failed.');
      return { data: companyPreferences('investor') };
    }
    if ([APPOINTMENTS, COMPANY_TOKEN_ENDPOINTS.MEMBER_RECORDS, PROFILES].includes(url)) return page([]);
    throw new Error(`Unexpected settings recovery read ${url}`);
  });
  renderCompanyPage(client, <SettingsPage />, 'Settings', { entry: '/settings', path: '/settings' });
  const settingsError = await screen.findByText('Your company access could not be loaded.');
  const retry = within(settingsError.closest('[role="alert"]')!).getByRole('button', { name: 'Try again' });
  await waitFor(() => expect(retry.matches(':disabled')).toBe(false));
  preferencesUnavailable = false;
  fireEvent.click(retry);
  await waitFor(() => expect(screen.queryByText('Your company access could not be loaded.')).toBeNull());
  expect(await screen.findByRole('heading', { level: 1, name: 'Profile' })).toBeTruthy();
  expect(api.post).not.toHaveBeenCalled();
});

it("retains a dashboard's validated company/class context and reads only the chosen company's members", async () => {
  api.get.mockImplementation(async (url: string) => {
    if (url === REGISTER) return page([harbour('ordinary'), inland('preference')]);
    return noCommands(url) ?? { data: register(url.includes('preference') ? 'preference' : 'ordinary') };
  });
  show(
    'investor',
    <>
      <CompanyRegisterPage />
      <LedgerLocation />
      <Link to="/" state={{ registerCompany: 'inland', registerToken: 'ordinary' }}>
        Open mismatched dashboard class
      </Link>
      <Link to="/?company=harbour" state={{ registerCompany: 'inland', registerToken: 'preference' }}>
        Open mismatched URL company
      </Link>
      <Link to="/#history" state={{ registerCompany: 'inland', registerToken: 'preference' }}>
        Open dashboard class
      </Link>
      <Link to="/#shareholders" state={{ registerCompany: 'inland' }}>
        Open dashboard shareholders
      </Link>
    </>,
  );
  expect(await screen.findByRole('link', { name: 'Choose company on Dashboard' })).toBeTruthy();
  expect(screen.queryByRole('combobox', { name: 'Company' })).toBeNull();
  expect(screen.queryByRole('button', { name: /shares/ })).toBeNull();
  expect(readUrls()).toEqual([REGISTER]);

  fireEvent.click(screen.getByRole('link', { name: 'Open mismatched dashboard class' }));
  expect(screen.queryByRole('combobox', { name: 'Company' })).toBeNull();
  expect(readUrls()).toEqual([REGISTER]);
  fireEvent.click(screen.getByRole('link', { name: 'Open mismatched URL company' }));
  expect(screen.getByRole('link', { name: 'Choose company on Dashboard' })).toBeTruthy();
  expect(readUrls()).toEqual([REGISTER]);
  fireEvent.click(screen.getByRole('link', { name: 'Open dashboard class' }));
  const preference = (await screen.findAllByRole('heading', { name: /^Preference shares ·/ })).find((heading) =>
    heading.closest('li'),
  )!;
  await waitFor(() => expect(document.activeElement).toBe(preference.closest('li')));
  expect(within(preference.closest('li')!).getByRole('heading', { name: 'Changes' })).toBeTruthy();
  expect(JSON.parse(screen.getByLabelText('Ledger location').textContent!).state.registerCompany).toBe('inland');
  expect(screen.queryByRole('link', { name: 'Share class' })).toBeNull();
  expect(screen.queryByRole('heading', { name: /^Ordinary shares ·/ })).toBeNull();
  expect(readUrls()).toContain(COMPANY_TOKEN_ENDPOINTS.HOLDERS('preference'));
  expect(readUrls()).not.toContain(COMPANY_TOKEN_ENDPOINTS.HOLDERS('ordinary'));
  expect(screen.queryByRole('table', { name: 'Company shareholders' })).toBeNull();

  fireEvent.click(screen.getByRole('link', { name: 'Use Harbour company' }));
  await waitFor(() =>
    expect(JSON.parse(screen.getByLabelText('Ledger location').textContent!).search).toBe('?company=harbour'),
  );
  expect(
    (await screen.findAllByRole('heading', { name: /^Ordinary shares ·/ })).find((heading) => heading.closest('li')),
  ).toBeTruthy();
  expect(JSON.parse(screen.getByLabelText('Ledger location').textContent!).search).toBe('?company=harbour');
  expect(screen.queryByRole('heading', { name: /^Preference shares ·/ })).toBeNull();
  expect(
    readUrls().filter(
      (url) =>
        url === COMPANY_TOKEN_ENDPOINTS.HOLDERS('preference') || url === COMPANY_TOKEN_ENDPOINTS.HOLDERS('ordinary'),
    ),
  ).toEqual([COMPANY_TOKEN_ENDPOINTS.HOLDERS('preference'), COMPANY_TOKEN_ENDPOINTS.HOLDERS('ordinary')]);
  expect(readUrls()).not.toContain(COMPANY_TOKEN_ENDPOINTS.BASE);
  expect(api.get.mock.calls.filter(([url]) => url === PARTICULARS).map(([, config]) => config.params.company)).toEqual([
    'inland',
    'harbour',
  ]);

  fireEvent.click(screen.getByRole('link', { name: 'Open dashboard shareholders' }));
  await waitFor(() =>
    expect(JSON.parse(screen.getByLabelText('Ledger location').textContent!).state.registerCompany).toBe('inland'),
  );
  await screen.findByRole('columnheader', { name: /PREFERENCE/ });
  fireEvent.click(screen.getByRole('link', { name: 'Use Harbour company' }));
  await waitFor(() =>
    expect(JSON.parse(screen.getByLabelText('Ledger location').textContent!).search).toBe('?company=harbour'),
  );
  await screen.findByRole('columnheader', { name: /ORDINARY/ });
  fireEvent.click(await screen.findByRole('button', { name: 'Filters' }));
  fireEvent.change(await screen.findByLabelText('Search people'), { target: { value: 'Example' } });
  expect(await screen.findByText(/match(es)? your search\./)).toBeTruthy();
  await act(async () => {});
  expect(
    new URLSearchParams(JSON.parse(screen.getByLabelText('Ledger location').textContent!).search).get('company'),
  ).toBe('harbour');
});

it("starts again for another signed-in account without showing the previous account's register or choice", async () => {
  api.get.mockImplementation(async (url: string) => {
    if (url === REGISTER) return page([harbour('ordinary'), inland('preference')]);
    return noCommands(url) ?? { data: register(url.includes('preference') ? 'preference' : 'ordinary') };
  });
  show('investor', <CompanyRegisterPage />, 'Register', { entry: '/?company=inland#shareholders' });
  const table = await screen.findByRole('table', { name: 'Company shareholders' });
  expect(within(table).getByText('Example Member')).toBeTruthy();

  let finish!: (response: ReturnType<typeof page>) => void;
  api.get.mockImplementation((url: string) =>
    url === REGISTER
      ? new Promise((resolve) => {
          finish = resolve;
        })
      : Promise.resolve(noCommands(url) ?? { data: register(url.includes('preference') ? 'preference' : 'ordinary') }),
  );
  const other = companyPreferences('investor');
  act(() =>
    client.setQueryData(USER_PREFERENCES_QUERY_KEY, {
      data: { ...other, userProfile: 'profile-two', userAccount: { ...other.userAccount!, uuid: 'account-two' } },
    }),
  );
  expect(screen.getByRole('status').textContent).toBe('Loading the register…');
  expect(screen.queryByRole('table', { name: 'Company shareholders' })).toBeNull();
  expect(screen.queryByRole('combobox', { name: 'Company' })).toBeNull();
  expect(screen.queryByText('Example Member')).toBeNull();
  await act(async () => finish(page([harbour('ordinary')])));
  expect(await screen.findByRole('link', { name: 'Choose company on Dashboard' })).toBeTruthy();
  expect(screen.queryByRole('table', { name: 'Company shareholders' })).toBeNull();
  expect(screen.getByRole('link', { name: 'Choose company on Dashboard' })).toBeTruthy();
  expect(readUrls().filter((url) => url === REGISTER)).toHaveLength(2);
});
