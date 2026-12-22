import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { notificationsService } from './notificationsService';

jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { extra: {} } } }));
jest.mock('expo-notifications', () => ({
  getPermissionsAsync: jest.fn().mockResolvedValue({ status: 'undetermined' }),
  requestPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  getExpoPushTokenAsync: jest.fn().mockResolvedValue({ data: 'synthetic-push-token' }),
}));
jest.mock('expo-secure-store', () => ({}));
jest.mock('@ledova/shared', () => ({}));
jest.mock('./apiClient', () => ({ apiClient: {} }));

it('asks for notification permission only when the build can receive notifications', async () => {
  await expect(notificationsService.getToken()).resolves.toBeNull();
  expect(Notifications.getPermissionsAsync).not.toHaveBeenCalled();
  expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();

  Constants.expoConfig!.extra = { eas: { projectId: 'synthetic-project' } };
  await expect(notificationsService.getToken()).resolves.toBe('synthetic-push-token');
  expect(Notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
});
