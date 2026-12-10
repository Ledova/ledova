import React from 'react';
import { Alert } from 'react-native';
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ApiClientProvider } from '@ledova/shared';
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react-native';
import { storeTokens } from '../../../services/tokenStorage';
import { EmailConfirmationScreen } from './EmailConfirmationScreen';

const mockNavigate = jest.fn();
const mockRefetch = jest.fn().mockResolvedValue(undefined);
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate }),
  useIsFocused: () => true,
}));
jest.mock('@ledova/shared', () => ({
  ...jest.requireActual('@ledova/shared'),
  useAuth: () => ({ isAuthenticated: false, refetch: mockRefetch }),
}));
jest.mock('../../../services/tokenStorage', () => ({ storeTokens: jest.fn() }));

it('requires the current password with the code and offers recovery without storing credentials or signing in', async () => {
  await AsyncStorage.clear();
  await AsyncStorage.setItem('signup_email', 'unfinished@example.test');
  const api = axios.create();
  const post = jest.spyOn(api, 'post');
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  const screen = await render(
    <ApiClientProvider client={api}>
      <EmailConfirmationScreen />
    </ApiClientProvider>,
  );
  await waitFor(() => expect(screen.getByText('Code sent to unfinished@example.test')).toBeTruthy());
  await fireEvent.changeText(screen.getByLabelText('Verification code'), '123456');
  await fireEvent.press(screen.getByRole('button', { name: 'Verify' }));
  expect(post).not.toHaveBeenCalled();
  await fireEvent.changeText(screen.getByLabelText('Current password'), '1234');
  post.mockRejectedValueOnce({
    response: { status: 400, data: { token: ['Invalid email, password or verification code.'] } },
  });
  await fireEvent.press(screen.getByRole('button', { name: 'Verify' }));
  await waitFor(() => expect(screen.getByText('Invalid email, password or verification code.')).toBeTruthy());
  expect(post).toHaveBeenLastCalledWith('/api/email-verification/', {
    email: 'unfinished@example.test',
    token: '123456',
    password: '1234',
  });
  expect(storeTokens).not.toHaveBeenCalled();
  expect(mockNavigate).not.toHaveBeenCalled();
  post.mockResolvedValueOnce({
    data: { message: 'If an eligible account exists, a password reset email will be sent.' },
  });
  await fireEvent.press(screen.getByRole('button', { name: 'Forgot password?' }));
  await waitFor(() =>
    expect(alert).toHaveBeenCalledWith('Check your email', expect.stringContaining('return here to sign in')),
  );
  expect(post).toHaveBeenLastCalledWith('/api/password-reset/request/', { email: 'unfinished@example.test' });
  expect(storeTokens).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText('Sign in after recovery'));
  expect(mockNavigate).toHaveBeenLastCalledWith('SignIn');
  expect(await AsyncStorage.getAllKeys()).toEqual(['signup_email']);

  post.mockResolvedValueOnce({
    data: { tokens: [{ accessToken: 'synthetic-access', refreshToken: 'synthetic-refresh' }] },
  });
  await fireEvent.press(screen.getByRole('button', { name: 'Verify' }));
  await waitFor(() => expect(mockNavigate).toHaveBeenLastCalledWith('AccountType'));
  expect(storeTokens).toHaveBeenCalledWith({ accessToken: 'synthetic-access', refreshToken: 'synthetic-refresh' });
  expect(mockRefetch).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText('Current password').props.value).toBe('');
  expect(await AsyncStorage.getAllKeys()).toEqual(['signup_email']);
  await cleanup();
});
