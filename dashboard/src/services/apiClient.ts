import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import {
  AUTH_ENDPOINTS,
  AUTH_QUERY_KEY,
  USER_PREFERENCES_QUERY_KEY,
  createUserFriendlyError,
  describeFailure,
  serverFailure,
  transportFailure,
} from '@ledova/shared';
import { queryClient } from './queryClient';

export type { UserFriendlyError } from '@ledova/shared';

type RetriableRequestConfig = InternalAxiosRequestConfig & { csrfRetried?: boolean };

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,

  xsrfCookieName: 'csrftoken',
  xsrfHeaderName: 'X-CSRFToken',
  withXSRFToken: true,
});

const isCsrfFailure = (error: AxiosError) => {
  const detail = (error.response?.data as { detail?: unknown } | undefined)?.detail;
  return error.response?.status === 403 && typeof detail === 'string' && detail.startsWith('CSRF Failed');
};

const SESSION_CALLS: string[] = [
  AUTH_ENDPOINTS.SIGNIN,
  AUTH_ENDPOINTS.SIGNOUT,
  AUTH_ENDPOINTS.SIGNUP,
  AUTH_ENDPOINTS.PASSWORD_RESET_REQUEST,
  AUTH_ENDPOINTS.PASSWORD_RESET_CONFIRM,
  AUTH_ENDPOINTS.EMAIL_VERIFICATION,
  AUTH_ENDPOINTS.RESEND_VERIFICATION,
  AUTH_ENDPOINTS.TOKEN_REFRESH,
];

const sessionSettled = () => {
  if (!queryClient.getQueryData<{ data: { valid: boolean } }>(AUTH_QUERY_KEY)?.data?.valid) return true;
  return [AUTH_QUERY_KEY, USER_PREFERENCES_QUERY_KEY].every((queryKey) => {
    const state = queryClient.getQueryState(queryKey);
    return state?.status === 'success' && state.fetchStatus === 'idle' && !state.isInvalidated;
  });
};

apiClient.interceptors.request.use((config) => {
  if (config.method !== 'get' && !SESSION_CALLS.includes(config.url ?? '') && !sessionSettled())
    throw createUserFriendlyError('Your session is being checked. Try again in a moment.');
  config.ledovaSubmissionGuard?.('request');
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (axios.isCancel(error)) return Promise.reject(error);
    const config = error.config as RetriableRequestConfig | undefined;
    config?.ledovaSubmissionGuard?.('response');
    if (config && !config.csrfRetried && isCsrfFailure(error)) {
      config.csrfRetried = true;
      return apiClient
        .get(AUTH_ENDPOINTS.VERIFY, { ledovaSubmissionGuard: config.ledovaSubmissionGuard })
        .then(() => apiClient.request(config));
    }

    console.error(`API request failed: ${describeFailure(error)}`);

    const failure = transportFailure(error, true) ?? serverFailure(error);
    if (failure) return Promise.reject(failure);

    return Promise.reject(error);
  },
);

export default apiClient;
