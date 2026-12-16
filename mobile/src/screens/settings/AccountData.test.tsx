import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react-native';
import { AccountData } from './AccountSettings';
import { apiClient } from '../../services/apiClient';
import { clearTokens } from '../../services/tokenStorage';

const mockReset = jest.fn();

jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ reset: mockReset }) }));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn() }));
jest.mock('../../services/apiClient', () => ({ apiClient: { post: jest.fn() } }));
jest.mock('../../services/tokenStorage', () => ({ clearTokens: jest.fn().mockResolvedValue(undefined) }));
jest.mock('../../services/documentCopies', () => ({ shareDocumentCopy: jest.fn() }));
jest.mock('../../services/sessionScope', () => ({ getSessionEpoch: jest.fn() }));

afterEach(cleanup);

it('confirms account closure with the current password and keeps the session after a refusal', async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false } },
  });
  client.setQueryData(['private-account'], { name: 'Synthetic account' });
  const post = jest.mocked(apiClient.post);
  post.mockRejectedValueOnce({
    isAxiosError: true,
    response: { status: 400, data: { currentPassword: ['Current password is incorrect.'] } },
  });
  post.mockResolvedValueOnce({ data: { message: 'Account closed.' } });
  const view = await render(
    <QueryClientProvider client={client}>
      <AccountData />
    </QueryClientProvider>,
  );

  await fireEvent.press(view.getByRole('button', { name: 'Delete account' }));
  expect(view.getByRole('button', { name: 'Delete', disabled: true })).toBeTruthy();
  const password = view.getByLabelText('Current password');
  expect(password.props.secureTextEntry).toBe(true);
  await fireEvent.changeText(password, 'discarded password');
  await fireEvent.press(view.getByRole('button', { name: 'Show current password' }));
  expect(view.getByLabelText('Current password').props.secureTextEntry).toBe(false);
  await fireEvent.press(view.getByRole('button', { name: 'Cancel' }));
  await fireEvent.press(view.getByRole('button', { name: 'Delete account' }));
  expect(view.getByLabelText('Current password').props).toMatchObject({ value: '', secureTextEntry: true });
  expect(post).not.toHaveBeenCalled();
  await fireEvent.changeText(view.getByLabelText('Current password'), 'wrong');
  await fireEvent.press(view.getByRole('button', { name: 'Delete', disabled: false }));
  expect(await view.findByText('Current password is incorrect.')).toBeTruthy();
  expect(clearTokens).not.toHaveBeenCalled();
  expect(mockReset).not.toHaveBeenCalled();
  expect(client.getQueryData(['private-account'])).toEqual({ name: 'Synthetic account' });
  await fireEvent.changeText(view.getByLabelText('Current password'), ' Current-Password-837! ');
  await fireEvent.press(view.getByRole('button', { name: 'Delete', disabled: false }));
  await waitFor(() => expect(mockReset).toHaveBeenCalledWith({ index: 0, routes: [{ name: 'SignIn' }] }));
  expect(post.mock.calls).toEqual([
    ['/api/user-profiles/delete-account/', { currentPassword: 'wrong' }],
    ['/api/user-profiles/delete-account/', { currentPassword: ' Current-Password-837! ' }],
  ]);
  expect(clearTokens).toHaveBeenCalledTimes(1);
  expect(client.getQueryData(['private-account'])).toBeUndefined();
  client.clear();
});
