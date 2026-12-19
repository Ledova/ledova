/** @vitest-environment jsdom */
import { afterEach, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import axios from 'axios';
import type { PropsWithChildren } from 'react';

import { ApiClientProvider } from '../../src/hooks/useApiClient';
import { useSignupCompanyRegistration } from '../../src/hooks/useSignupCompanyRegistration';
import { useSignupReview } from '../../src/hooks/useSignupReview';
import { appointmentReceipt } from '../../src/utils/appointments';
import type { OwnCompanyAppointment } from '../../src/types';
import {
  COMPANY_AUTHORITY_DECLARATION,
  COMPANY_SIGNUP_DECLARATION,
  COMPANY_SIGNUP_DECLARATION_VERSION,
} from '../../src/constants/business/company-authority';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('accepts current company terms only on explicit completion, resumes setup without uploads and refuses completion after authority is lost', async () => {
  const api = axios.create();
  const query = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const wrapper = ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={query}>
      <ApiClientProvider client={api}>{children}</ApiClientProvider>
    </QueryClientProvider>
  );
  const company = { uuid: 'company-a', name: 'Example Company', acn: '123456789', companyType: 'pty', status: 'draft' };
  const profile = { uuid: 'profile-a', fullName: 'Example Director', isSignupCompleted: false };
  let companySaved = false;
  let preferencesMode: 'ready' | 'missing' | 'failed' = 'ready';
  let request: Record<string, unknown> | null = null;
  const withdrawnRequests: Record<string, unknown>[] = [];
  let requestSubmissions = 0;
  let effective = false;
  let declarationVersion = COMPANY_SIGNUP_DECLARATION_VERSION;
  let source = 'initial';
  let delegation = ['admin', 'prepare', 'approve', 'apply', 'finance', 'read_register'];
  let expiresAt: string | null = null;
  let appointmentCompany = company.uuid;
  let appointmentStatus = 'active';
  let retainedTerms: Record<string, unknown> | null = null;
  const termsReceipt = () => ({
    company: company.uuid,
    appointment: 'appointment-a',
    acceptedBy: 1,
    acceptedProfile: profile.uuid,
    declarationVersion: COMPANY_SIGNUP_DECLARATION_VERSION,
    declarationText: COMPANY_SIGNUP_DECLARATION,
    acceptedAt: `${COMPANY_SIGNUP_DECLARATION_VERSION}T00:00:00Z`,
  });
  let failProfileCompletion = true;
  let refuseReads = false;
  let holdAuthRefresh = false;
  let holdProfileRefresh = false;
  let failProfileRefresh = false;
  let finishAuthRefresh: (() => void) | null = null;
  let finishProfileRefresh: (() => void) | null = null;
  const appointment = () => ({
    uuid: 'appointment-a',
    company: appointmentCompany,
    status: appointmentStatus,
    capabilities: ['admin'],
    isEffective: effective,
    declarationVersion,
    declarationText:
      declarationVersion === COMPANY_SIGNUP_DECLARATION_VERSION
        ? COMPANY_SIGNUP_DECLARATION
        : COMPANY_AUTHORITY_DECLARATION,
    delegatableCapabilities: delegation,
    expiresAt,
    source,
    createdAt: '2026-10-14T00:00:00Z',
    signupTerms:
      declarationVersion === COMPANY_SIGNUP_DECLARATION_VERSION && source === 'initial'
        ? termsReceipt()
        : retainedTerms,
  });
  vi.spyOn(api, 'get').mockImplementation(async (url) => {
    if (url === '/api/auth/verify/') {
      if (holdAuthRefresh)
        await new Promise<void>((resolve) => {
          finishAuthRefresh = resolve;
        });
      return { data: { valid: true } };
    }
    if (url === '/api/user-preferences/') {
      if (preferencesMode === 'failed') throw new Error('Preferences refused');
      if (preferencesMode === 'missing') return { data: { userProfile: null, userAccount: null } };
      return { data: { userProfile: profile.uuid, userAccount: { uuid: 'account-a', role: 'company' } } };
    }
    if (url === '/api/user-profiles/') {
      if (holdProfileRefresh)
        await new Promise<void>((resolve) => {
          finishProfileRefresh = resolve;
        });
      if (failProfileRefresh) throw new Error('Profile refresh failed');
      return { data: { results: [profile] } };
    }
    if (url === '/api/v1/companies/') return { data: { results: companySaved ? [company] : [] } };
    if (url === '/api/v1/companies/company-a/') return { data: company };
    if (url === '/api/v1/company-authority/requests/') {
      if (refuseReads) throw new Error('Source refused');
      return { data: { results: [...withdrawnRequests, ...(request ? [request] : [])] } };
    }
    if (url === '/api/v1/company-authority/appointments/')
      return { data: { results: request?.status === 'admitted' ? [appointment()] : [] } };
    throw new Error('Unexpected read');
  });
  const post = vi.spyOn(api, 'post').mockImplementation(async (url, body) => {
    if (url === '/api/v1/companies/') {
      expect(body).toMatchObject({
        name: company.name,
        acn: company.acn,
        primaryContact: { firstName: 'Example', lastName: 'Director' },
      });
      companySaved = true;
      throw new Error('Company response interrupted after saving');
    }
    if (url === '/api/v1/company-authority/requests/') {
      requestSubmissions++;
      expect(body).toEqual({
        company: company.uuid,
        idempotencyKey:
          requestSubmissions === 1 ? '11111111-1111-4111-8111-111111111111' : '22222222-2222-4222-8222-222222222222',
        requestedCapabilities: ['admin'],
        delegatableCapabilities: ['admin', 'prepare', 'approve', 'apply', 'finance', 'read_register'],
      });
      request = {
        ...(body as Record<string, unknown>),
        uuid: requestSubmissions === 1 ? 'request-a' : 'request-b',
        status: 'pending',
        companyIdentityRaw: { acn: company.acn },
        originalFilename: '',
        fileUrl: null,
      };
      if (requestSubmissions === 1) throw new Error('Response interrupted after saving');
      return { data: request };
    }
    if (url === '/api/v1/company-authority/requests/request-a/withdraw/') {
      expect(body).toEqual({});
      const withdrawn = { ...request, status: 'withdrawn', withdrawnAt: '2026-10-14T00:00:00Z' };
      withdrawnRequests.push(withdrawn);
      request = null;
      return { data: withdrawn };
    }
    if (url === '/api/v1/company-authority/requests/request-b/admit/') {
      expect(body).toEqual({ declarationVersion: COMPANY_SIGNUP_DECLARATION_VERSION, acceptDeclaration: true });
      effective = true;
      request = { ...request, status: 'admitted', appointment: appointment() };
      return { data: request };
    }
    if (url === '/api/v1/company-authority/appointments/appointment-a/signup-terms/') {
      expect(body).toEqual({ declarationVersion: COMPANY_SIGNUP_DECLARATION_VERSION, acceptDeclaration: true });
      retainedTerms ??= termsReceipt();
      return { data: appointment() };
    }
    throw new Error('Unexpected mutation');
  });
  const complete = vi.spyOn(api, 'patch').mockImplementation(async (url, body) => {
    if (url === '/api/v1/companies/company-a/') {
      expect(body).toMatchObject({ name: company.name, acn: company.acn });
      return { data: company };
    }
    if (url === '/api/user-profiles/profile-a/') {
      expect(body).toMatchObject({ termsVersion: COMPANY_SIGNUP_DECLARATION_VERSION, termsAndConditions: true });
      if (failProfileCompletion) throw new Error('Profile completion interrupted');
      return { data: { ...profile, isSignupCompleted: true } };
    }
    throw new Error('Unexpected update');
  });
  const completedProfiles = () => complete.mock.calls.filter(([url]) => url === '/api/user-profiles/profile-a/');
  const continued = vi.fn();
  let registration = renderHook(() => useSignupCompanyRegistration(), { wrapper });
  await waitFor(() => expect(registration.result.current.canSubmit).toBe(true));
  act(() => {
    registration.result.current.setFieldValue('name', company.name);
    registration.result.current.setFieldValue('acn', company.acn);
  });
  await act(async () => registration.result.current.handleSubmit(continued));
  await waitFor(() => expect(registration.result.current.form.name).toBe(company.name));
  await waitFor(() => expect(registration.result.current.canSubmit).toBe(true));
  expect(continued).not.toHaveBeenCalled();
  expect(post.mock.calls.filter(([url]) => url === '/api/v1/companies/')).toHaveLength(1);
  await act(async () => registration.result.current.handleSubmit(continued));
  expect(continued).toHaveBeenCalledTimes(1);
  expect(post.mock.calls.filter(([url]) => url === '/api/v1/companies/')).toHaveLength(1);
  expect(complete.mock.calls.filter(([url]) => url === '/api/v1/companies/company-a/')).toHaveLength(1);
  expect(completedProfiles()).toHaveLength(0);
  preferencesMode = 'failed';
  await act(async () => registration.result.current.retryLoad());
  await waitFor(() => expect(registration.result.current.loadError).toBeTruthy());
  expect(registration.result.current.isLoading).toBe(false);
  expect(registration.result.current.canSubmit).toBe(false);
  await act(async () => registration.result.current.handleSubmit(continued));
  expect(continued).toHaveBeenCalledTimes(1);
  expect(complete.mock.calls.filter(([url]) => url === '/api/v1/companies/company-a/')).toHaveLength(1);
  preferencesMode = 'ready';
  await act(async () => registration.result.current.retryLoad());
  await waitFor(() => expect(registration.result.current.canSubmit).toBe(true));
  registration.unmount();
  const finished = vi.fn();
  const newKey = vi
    .fn()
    .mockReturnValueOnce('11111111-1111-4111-8111-111111111111')
    .mockReturnValue('22222222-2222-4222-8222-222222222222');
  let mounted = renderHook(() => useSignupReview('company', finished, undefined, newKey), { wrapper });
  await waitFor(() => expect(mounted.result.current.isLoading).toBe(false));
  await waitFor(() => expect(mounted.result.current.canCompleteSignup).toBe(true));
  expect(post.mock.calls.filter(([url]) => url === '/api/v1/company-authority/requests/')).toHaveLength(0);
  expect(completedProfiles()).toHaveLength(0);
  await act(async () => {
    await expect(mounted.result.current.completeSignup()).rejects.toThrow('Response interrupted');
  });
  expect(completedProfiles()).toHaveLength(0);
  await waitFor(() => expect(mounted.result.current.authorityRequest?.uuid).toBe('request-a'));
  request = { ...(request ?? {}), companyIdentityRaw: { acn: '987654320' } };
  await act(async () => mounted.result.current.refreshAuthority());
  await waitFor(() => expect(mounted.result.current.authorityError).toMatch(/company details changed/));
  expect(mounted.result.current.canCompleteSignup).toBe(false);
  await act(async () => mounted.result.current.completeSignup());
  expect(post.mock.calls.filter(([url]) => url.endsWith('/admit/'))).toHaveLength(0);
  expect(completedProfiles()).toHaveLength(0);
  request = { ...request, companyIdentityRaw: { acn: company.acn } };
  await act(async () => mounted.result.current.refreshAuthority());
  await waitFor(() => expect(mounted.result.current.canCompleteSignup).toBe(true));
  request = { ...request, delegatableCapabilities: ['admin'] };
  await act(async () => expect(mounted.result.current.completeSignup()).rejects.toThrow('did not match'));
  await waitFor(() => expect(mounted.result.current.authorityError).toMatch(/previous permissions/));
  expect(mounted.result.current.canCompleteSignup).toBe(false);
  await act(async () => mounted.result.current.completeSignup());
  expect(completedProfiles()).toHaveLength(0);
  expect(post.mock.calls.filter(([url]) => url.endsWith('/admit/'))).toHaveLength(0);
  request = { ...request, requestedExpiresAt: '2020-10-14T00:00:00Z' };
  await act(async () => mounted.result.current.refreshAuthority());
  await waitFor(() => expect(mounted.result.current.authorityError).toMatch(/saved setup has expired/));
  expect(mounted.result.current.authorityRequest?.status).toBe('pending');
  expect(mounted.result.current.canCompleteSignup).toBe(false);
  await act(async () => mounted.result.current.completeSignup());
  expect(completedProfiles()).toHaveLength(0);
  expect(post.mock.calls.filter(([url]) => url === '/api/v1/company-authority/requests/request-a/admit/')).toHaveLength(
    0,
  );
  await act(async () => mounted.result.current.resetAuthorityRequest());
  expect(withdrawnRequests).toHaveLength(1);
  expect(withdrawnRequests[0]).toMatchObject({
    uuid: 'request-a',
    status: 'withdrawn',
    delegatableCapabilities: ['admin'],
  });
  await waitFor(() => expect(mounted.result.current.authorityRequest).toBeNull());
  expect(post.mock.calls.filter(([url]) => url.endsWith('/admit/'))).toHaveLength(0);
  mounted.unmount();
  mounted = renderHook(() => useSignupReview('company', finished, undefined, newKey), { wrapper });
  await waitFor(() => expect(mounted.result.current.canCompleteSignup).toBe(true));
  expect(post.mock.calls.filter(([url]) => url === '/api/v1/company-authority/requests/')).toHaveLength(1);
  await act(async () => {
    await expect(mounted.result.current.completeSignup()).rejects.toThrow('Profile completion interrupted');
  });
  expect(finished).not.toHaveBeenCalled();
  expect(post.mock.calls.filter(([url]) => url === '/api/v1/company-authority/requests/request-b/admit/')).toHaveLength(
    1,
  );
  mounted.unmount();
  mounted = renderHook(() => useSignupReview('company', finished, undefined, newKey), { wrapper });
  await waitFor(() => expect(mounted.result.current.authorityReady).toBe(true));
  failProfileCompletion = false;
  await waitFor(() => expect(mounted.result.current.canCompleteSignup).toBe(true));
  await act(async () => mounted.result.current.completeSignup());
  expect(post.mock.calls.filter(([url]) => url === '/api/v1/company-authority/requests/request-b/admit/')).toHaveLength(
    1,
  );
  expect(post.mock.calls.filter(([url]) => url === '/api/v1/company-authority/requests/')).toHaveLength(2);
  expect(post.mock.calls.filter(([url]) => url === '/api/v1/company-authority/requests/request-a/admit/')).toHaveLength(
    0,
  );
  expect(newKey).toHaveBeenCalledTimes(2);
  expect(completedProfiles()).toHaveLength(2);
  expect(finished).toHaveBeenCalledTimes(1);

  const historicalAppointment: OwnCompanyAppointment = {
    ...appointment(),
    companyName: company.name,
    companyStatus: 'active',
    companyStatusDisplay: 'Active',
    capabilities: ['admin'],
    delegatableCapabilities: ['admin'],
    source: 'initial',
    status: 'active',
    revokedAt: null,
    revocationBlockedReason: null,
    signupTerms: null,
    declarationVersion: '2026-11-22',
    declarationText:
      'I am authorised to act for this company, including setting up and administering its workspace and users, and I accept the Terms of Service (version 2026-11-22) on its behalf. The company is responsible for its records and decisions, its legal and regulatory obligations, who may hold its shares and the identity checks it needs, and Ledova does not review or approve them.',
  };
  expect(appointmentReceipt(historicalAppointment)).toBe(true);
  expect(appointmentReceipt({ ...historicalAppointment, declarationVersion: COMPANY_SIGNUP_DECLARATION_VERSION })).toBe(
    false,
  );

  mounted.unmount();
  query.clear();
  declarationVersion = '2026-10-04';
  source = 'invitation';
  delegation = [];
  expiresAt = '2027-10-14T00:00:00Z';
  failProfileCompletion = true;
  const originalAppointment = appointment();
  mounted = renderHook(() => useSignupReview('company', finished, undefined, newKey), { wrapper });
  await waitFor(() => expect(mounted.result.current.authorityReady).toBe(true));
  await waitFor(() => expect(mounted.result.current.canCompleteSignup).toBe(true));
  const termSubmissions = () =>
    post.mock.calls.filter(([url]) => url === '/api/v1/company-authority/appointments/appointment-a/signup-terms/');
  expect(termSubmissions()).toHaveLength(0);
  expect(retainedTerms).toBeNull();
  await act(async () =>
    expect(mounted.result.current.completeSignup()).rejects.toThrow('Profile completion interrupted'),
  );
  expect(termSubmissions()).toHaveLength(1);
  expect(retainedTerms).toEqual(termsReceipt());
  expect({ ...appointment(), signupTerms: null }).toEqual(originalAppointment);
  expect(finished).toHaveBeenCalledTimes(1);
  mounted.unmount();
  mounted = renderHook(() => useSignupReview('company', finished, undefined, newKey), { wrapper });
  await waitFor(() => expect(mounted.result.current.canCompleteSignup).toBe(true));
  expect(termSubmissions()).toHaveLength(1);
  failProfileCompletion = false;
  await act(async () => mounted.result.current.completeSignup());
  expect(termSubmissions()).toHaveLength(1);
  expect({ ...appointment(), signupTerms: null }).toEqual(originalAppointment);
  expect(post.mock.calls.filter(([url]) => url === '/api/v1/company-authority/requests/request-b/admit/')).toHaveLength(
    1,
  );
  expect(post.mock.calls.filter(([url]) => url === '/api/v1/company-authority/requests/')).toHaveLength(2);
  expect(post.mock.calls.filter(([url]) => url.endsWith('/admit/'))).toHaveLength(1);
  expect(completedProfiles()).toHaveLength(4);
  expect(finished).toHaveBeenCalledTimes(2);

  appointmentStatus = 'revoked';
  effective = false;
  await act(async () => mounted.result.current.refreshAuthority());
  await waitFor(() => expect(mounted.result.current.canCompleteSignup).toBe(false));
  await waitFor(() => expect(mounted.result.current.authorityError).toMatch(/no longer current/));
  await act(async () => mounted.result.current.completeSignup());
  expect(completedProfiles()).toHaveLength(4);
  appointmentStatus = 'active';
  effective = true;
  expiresAt = '2020-10-14T00:00:00Z';
  await act(async () => mounted.result.current.refreshAuthority());
  await waitFor(() => expect(mounted.result.current.canCompleteSignup).toBe(false));
  await act(async () => mounted.result.current.completeSignup());
  expect(completedProfiles()).toHaveLength(4);
  expiresAt = '2027-10-14T00:00:00Z';
  appointmentCompany = 'company-b';
  await act(async () => mounted.result.current.refreshAuthority());
  await waitFor(() => expect(mounted.result.current.canCompleteSignup).toBe(false));
  await act(async () => mounted.result.current.completeSignup());
  expect(termSubmissions()).toHaveLength(1);
  expect(completedProfiles()).toHaveLength(4);
  appointmentCompany = company.uuid;
  refuseReads = true;
  await act(async () => expect(mounted.result.current.refreshAuthority()).rejects.toThrow('Source refused'));
  expect(mounted.result.current.canCompleteSignup).toBe(false);
  await waitFor(() => expect(mounted.result.current.authorityReady).toBe(false));
  expect(completedProfiles()).toHaveLength(4);
  mounted.unmount();
  query.clear();
  preferencesMode = 'missing';
  registration = renderHook(() => useSignupCompanyRegistration(), { wrapper });
  await waitFor(() =>
    expect(registration.result.current.loadError).toMatch(/signed-in account could not be confirmed/),
  );
  expect(registration.result.current.isLoading).toBe(false);
  expect(registration.result.current.canSubmit).toBe(false);
  preferencesMode = 'failed';
  await act(async () => registration.result.current.retryLoad());
  await waitFor(() => expect(registration.result.current.loadError).toBeTruthy());
  expect(registration.result.current.isLoading).toBe(false);
  expect(registration.result.current.canSubmit).toBe(false);
  preferencesMode = 'ready';
  await act(async () => registration.result.current.retryLoad());
  await waitFor(() => expect(registration.result.current.canSubmit).toBe(true));
  expect(registration.result.current.form.name).toBe(company.name);
  expect(post.mock.calls.filter(([url]) => url === '/api/v1/companies/')).toHaveLength(1);
  registration.unmount();
  query.clear();
  mounted = renderHook(() => useSignupReview('investor', finished), { wrapper });
  await waitFor(() => expect(mounted.result.current.canCompleteSignup).toBe(true));
  holdAuthRefresh = true;
  holdProfileRefresh = true;
  let completion = Promise.resolve();
  await act(async () => {
    completion = mounted.result.current.completeSignup();
  });
  await waitFor(() => expect(finishAuthRefresh).not.toBeNull());
  await waitFor(() => expect(finishProfileRefresh).not.toBeNull());
  expect(finished).toHaveBeenCalledTimes(2);
  await act(async () => {
    holdProfileRefresh = false;
    finishProfileRefresh?.();
  });
  expect(finished).toHaveBeenCalledTimes(2);
  await act(async () => {
    holdAuthRefresh = false;
    finishAuthRefresh?.();
    await completion;
  });
  expect(completedProfiles()).toHaveLength(5);
  expect(finished).toHaveBeenCalledTimes(3);
  mounted.unmount();
  query.clear();
  finishAuthRefresh = null;
  finishProfileRefresh = null;
  mounted = renderHook(() => useSignupReview('investor', finished), { wrapper });
  await waitFor(() => expect(mounted.result.current.canCompleteSignup).toBe(true));
  holdAuthRefresh = true;
  holdProfileRefresh = true;
  await act(async () => {
    completion = mounted.result.current.completeSignup();
  });
  await waitFor(() => expect(finishAuthRefresh).not.toBeNull());
  await waitFor(() => expect(finishProfileRefresh).not.toBeNull());
  await act(async () => {
    holdAuthRefresh = false;
    finishAuthRefresh?.();
  });
  expect(finished).toHaveBeenCalledTimes(3);
  failProfileRefresh = true;
  await act(async () => {
    holdProfileRefresh = false;
    finishProfileRefresh?.();
    await expect(completion).rejects.toThrow('Profile refresh failed');
  });
  expect(completedProfiles()).toHaveLength(6);
  expect(finished).toHaveBeenCalledTimes(3);
  failProfileRefresh = false;
  mounted.unmount();
  query.clear();
});
