import { SIGNUP_NETWORK_ERROR } from '../constants/business/signup';
import type { UserFriendlyError } from '../types';

export function failureStatus(failure: unknown) {
  return (failure as { response?: { status?: number } })?.response?.status;
}

export function createUserFriendlyError(message: string, originalError?: unknown): UserFriendlyError {
  const error = new Error(message) as UserFriendlyError;
  error.isUserFriendly = true;
  error.originalError = originalError;
  return error;
}

function hasServiceErrorDetail(error: unknown): boolean {
  if (!error || typeof error !== 'object' || !('response' in error)) return false;
  const data = (error as { response?: { data?: unknown } }).response?.data;
  if (!data || typeof data !== 'object') return false;
  const detail = (data as { detail?: unknown }).detail;
  return typeof detail === 'string' && detail.trim().length > 0;
}

interface FailureShape {
  name?: unknown;
  code?: unknown;
  message?: unknown;
  response?: { status?: unknown } | null;
  config?: { method?: unknown; url?: unknown } | null;
}

function requestPath(url: unknown): string | null {
  if (typeof url !== 'string') return null;
  const path = url.split(/[?#]/, 1).join('').trim();
  return path.length > 0 ? path : null;
}

export function describeFailure(error: unknown): string {
  if (typeof error === 'string') return error.length > 0 ? error : 'empty failure';
  if (!error || typeof error !== 'object') return 'unknown failure';

  const failure = error as FailureShape;
  const request: string[] = [];

  const status = failureStatus(failure);
  if (typeof status === 'number') request.push(`status=${status}`);

  if (typeof failure.code === 'string' && failure.code.length > 0) request.push(`code=${failure.code}`);

  const path = requestPath(failure.config?.url);
  if (path) {
    const method = failure.config?.method;
    request.push(
      typeof method === 'string' && method.length > 0 ? `request=${method.toUpperCase()} ${path}` : `request=${path}`,
    );
  }

  if (request.length > 0) return request.join(' ');

  const local: string[] = [];
  if (typeof failure.name === 'string' && failure.name.length > 0) local.push(failure.name);
  if (typeof failure.message === 'string' && failure.message.length > 0) local.push(failure.message);

  return local.length > 0 ? local.join(': ') : 'unknown failure';
}

interface ApiErrorReading {
  generalError?: string;
  fieldErrors?: Record<string, string[]>;
}

const ANNOUNCEMENT_KEYS = ['detail', 'error', 'message'] as const;

const KEYS_BELONGING_TO_NO_FIELD = ['nonFieldErrors', 'non_field_errors'] as const;

const KEYS_HOLDING_CODES = ['unmetRequirements'] as const;

const MARKUP = /<[a-z!/?][^<>]*>/i;

function isSentence(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && !MARKUP.test(value);
}

function sentenceListOf(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const sentences = value.filter(isSentence);
  return sentences.length > 0 ? sentences : null;
}

function announcementOf(value: unknown): string[] | null {
  if (typeof value === 'string') return isSentence(value) ? [value] : null;
  return sentenceListOf(value);
}

interface ReadApiErrorOptions {
  fallback: string;
  displayedFields?: readonly string[];
  unanswered?: string;
}

function unansweredSentence(error: unknown, otherwise: string): string | null {
  const failure = error as (Partial<UserFriendlyError> & { response?: unknown }) | null | undefined;
  if (failure?.response) return null;
  return failure?.isUserFriendly === true && typeof failure.message === 'string' && failure.message.trim()
    ? failure.message
    : otherwise;
}

export function readApiError(error: unknown, options: ReadApiErrorOptions): ApiErrorReading {
  const { fallback, displayedFields, unanswered } = options;
  const unansweredReading = unanswered === undefined ? null : unansweredSentence(error, unanswered);
  if (unansweredReading !== null) return { generalError: unansweredReading };
  const response = (error as { response?: { status?: number; data?: unknown } })?.response;
  if (!response || !('data' in response)) return { generalError: fallback };

  const data = response.data;
  const bareBody = typeof data === 'string' || Array.isArray(data);
  if (bareBody && (failureStatus(error) ?? 0) >= 500) return { generalError: fallback };
  const announcedByTheBody = announcementOf(data);
  if (announcedByTheBody) return { generalError: announcedByTheBody.join(' ') };
  if (!data || typeof data !== 'object') return { generalError: fallback };

  const body = data as Record<string, unknown>;
  const announced = ANNOUNCEMENT_KEYS.reduce<string[] | null>((found, key) => found ?? announcementOf(body[key]), null);

  const toAnnounce: string[] = announced ? [...announced] : [];
  const toMark: Record<string, string[]> = {};

  for (const [key, value] of Object.entries(body)) {
    if ((ANNOUNCEMENT_KEYS as readonly string[]).includes(key)) continue;
    if ((KEYS_HOLDING_CODES as readonly string[]).includes(key)) continue;
    const sentences = sentenceListOf(value);
    if (!sentences) continue;
    const noFieldWillRenderIt =
      (KEYS_BELONGING_TO_NO_FIELD as readonly string[]).includes(key) ||
      (displayedFields !== undefined && !displayedFields.includes(key));
    if (noFieldWillRenderIt) toAnnounce.push(...sentences);
    else toMark[key] = sentences;
  }

  const reading: ApiErrorReading = {};
  if (toAnnounce.length > 0) reading.generalError = toAnnounce.join(' ');
  if (Object.keys(toMark).length > 0) reading.fieldErrors = toMark;
  if (!reading.generalError && !reading.fieldErrors) reading.generalError = fallback;
  return reading;
}

export function readSignupError(error: unknown, fallback: string, displayedFields?: readonly string[]) {
  return readApiError(error, { fallback, displayedFields, unanswered: SIGNUP_NETWORK_ERROR });
}

export function apiErrorSentence(error: unknown, fallback: string, unanswered?: string): string {
  const reading = readApiError(error, { fallback, unanswered });
  const everythingItSaid: string[] = [];
  if (reading.generalError) everythingItSaid.push(reading.generalError);
  if (reading.fieldErrors)
    for (const sentences of Object.values(reading.fieldErrors)) everythingItSaid.push(...sentences);
  return everythingItSaid.length > 0 ? everythingItSaid.join(' ') : fallback;
}

export function failureSentence(error: unknown, fallback: string): string {
  const own = error instanceof Error && error.message.trim() ? error.message : fallback;
  return apiErrorSentence(error, fallback, own);
}

const UNLISTED_REQUIREMENT = 'Another requirement is not met. Refresh before continuing.';

export function refusalSentences(
  codes: readonly unknown[],
  copy: Readonly<Record<string, string>>,
  otherwise = UNLISTED_REQUIREMENT,
): string[] {
  const sentenceFor = (code: unknown) => {
    const key = String(code);
    return (Object.prototype.hasOwnProperty.call(copy, key) && copy[key]) || otherwise;
  };
  return [...new Set(codes.map(sentenceFor))];
}

export function refusalSentence(
  error: unknown,
  copy: Readonly<Record<string, string>>,
  otherwise?: string,
): string | null {
  const codes = (error as { response?: { data?: { unmetRequirements?: unknown } } } | null)?.response?.data
    ?.unmetRequirements;
  return Array.isArray(codes) && codes.length > 0 ? refusalSentences(codes, copy, otherwise).join(' ') : null;
}

type SignInErrorReading = ApiErrorReading;

const THROTTLED_WITHOUT_A_WINDOW = 'Too many sign-in attempts. Please wait before trying again.';
const UNRECOGNISED = 'Unable to sign in at the moment. Please try again later.';

function throttleMessage(retryAfterSeconds: number | null): string {
  if (retryAfterSeconds === null || !Number.isFinite(retryAfterSeconds) || retryAfterSeconds <= 0) {
    return THROTTLED_WITHOUT_A_WINDOW;
  }
  const minutes = Math.ceil(retryAfterSeconds / 60);
  if (minutes < 60) {
    return `Too many sign-in attempts. Please try again in about ${minutes} minute${minutes === 1 ? '' : 's'}.`;
  }
  const hours = Math.ceil(minutes / 60);
  return `Too many sign-in attempts. Please try again in about ${hours} hour${hours === 1 ? '' : 's'}.`;
}

function retryAfterOf(response: { headers?: unknown; data?: unknown }): number | null {
  const headers = response.headers;
  if (headers && typeof headers === 'object') {
    const raw =
      (headers as Record<string, unknown>)['retry-after'] ?? (headers as Record<string, unknown>)['Retry-After'];
    const seconds = Number(raw);
    if (Number.isFinite(seconds) && seconds > 0) return seconds;
  }
  const detail = (response.data as { detail?: unknown } | undefined)?.detail;
  if (typeof detail === 'string') {
    const found = detail.match(/(\d{1,9})\s*seconds?/);
    if (found) return Number(found[1]);
  }
  return null;
}

export function readSignInError(error: unknown): SignInErrorReading {
  const response = (error as { response?: { status?: number; headers?: unknown; data?: unknown } })?.response;
  if (!response || !('data' in response)) return { generalError: UNRECOGNISED };

  if (failureStatus(error) === 429) return { generalError: throttleMessage(retryAfterOf(response)) };

  return readApiError(error, { fallback: UNRECOGNISED });
}

type TransportFailure = { response?: { status?: number } | null; code?: string; message?: string };

const TIMED_OUT = 'Request timed out. Please check your connection and try again.';
const UNREACHABLE = 'Unable to connect to our servers. Please check your internet connection and try again.';
const UNAVAILABLE = 'Our servers are temporarily unavailable. Please try again in a few moments.';

export function transportFailure(error: unknown, detailedNetwork = false): UserFriendlyError | null {
  const failure = error as TransportFailure;
  if (!failure.response) {
    const message = failure.message ?? '';
    if (failure.code === 'ECONNABORTED' || (detailedNetwork && message.includes('timeout')))
      return createUserFriendlyError(TIMED_OUT, error);
    if (
      failure.code === 'ERR_NETWORK' ||
      (detailedNetwork && ['Network Error', 'ECONNREFUSED', 'ENOTFOUND'].some((detail) => message.includes(detail)))
    )
      return createUserFriendlyError(UNREACHABLE, error);
  }
  return null;
}

export function serverFailure(error: unknown): UserFriendlyError | null {
  const status = (error as TransportFailure).response?.status;
  if (!status || status < 500) return null;
  if (status === 503 && hasServiceErrorDetail(error)) return null;
  return createUserFriendlyError(UNAVAILABLE, error);
}
