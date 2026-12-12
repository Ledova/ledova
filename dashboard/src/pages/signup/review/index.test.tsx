// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import SignupReview from '.';
import { useReview } from './useReview';
import {
  COMPANY_AUTHORITY_DECLARATION,
  COMPANY_AUTHORITY_DECLARATION_VERSION,
  COMPANY_SIGNUP_DECLARATION,
  COMPANY_SIGNUP_DECLARATION_VERSION,
  COMPANY_SIGNUP_DECLARATIONS,
  TERMS_VERSION,
  appointmentReceipt,
} from '@ledova/shared';
import { APPOINTMENT } from '../../../testSupport/company';

vi.mock('./useReview', () => ({ useReview: vi.fn() }));

it('reuses saved company details and clearly accepts authority and Terms through explicit completion without checkboxes or uploads', () => {
  const address = '17 Example Street,\nSydney NSW 2000, Australia';
  const state = {
    data: { userProfile: { fullName: 'Example Director', residentialAddress: address } },
    company: { uuid: 'company-a', name: 'Example Company', acn: '123456789', companyType: 'pty' },
    isCompany: true,
    isLoading: false,
    error: null,
    completionError: null,
    completeSignup: vi.fn().mockResolvedValue(undefined),
    isSubmitting: false,
    canCompleteSignup: false,
    retryLoad: vi.fn(),
    authorityRequest: null,
    authorityReady: false,
    authorityError: null,
    resetAuthorityRequest: vi.fn().mockResolvedValue(undefined),
    isResettingAuthority: false,
  };
  vi.mocked(useReview).mockReturnValue(state as never);
  const view = render(
    <MemoryRouter>
      <SignupReview />
    </MemoryRouter>,
  );
  expect(screen.getByRole('heading', { name: 'Complete company setup' })).toBeTruthy();
  expect(screen.getByText('Example Company')).toBeTruthy();
  expect(screen.getByText('Address')).toBeTruthy();
  expect(screen.getByText(address, { normalizer: (value) => value }).textContent).toBe(address);
  expect(screen.getByRole('button', { name: 'Complete company setup' }).hasAttribute('disabled')).toBe(true);
  expect(screen.queryByRole('checkbox')).toBeNull();
  expect(screen.queryByLabelText('Supporting document')).toBeNull();
  expect(screen.queryByText('Phone')).toBeNull();
  expect(screen.queryByText('Allow me to appoint company administrators')).toBeNull();
  expect(
    screen.getByText(/By completing setup, you confirm that you are authorised to act for Example Company/),
  ).toBeTruthy();
  expect(screen.getByRole('link', { name: /Terms of Service/ }).getAttribute('href')).toContain(
    `/terms-of-service/${TERMS_VERSION}`,
  );
  expect(state.completeSignup).not.toHaveBeenCalled();
  expect(screen.getByText('Please ensure all information is complete to proceed.')).toBeTruthy();
  vi.mocked(useReview).mockReturnValue({ ...state, isSubmitting: true } as never);
  view.rerender(
    <MemoryRouter>
      <SignupReview />
    </MemoryRouter>,
  );
  expect(screen.queryByText('Please ensure all information is complete to proceed.')).toBeNull();

  vi.mocked(useReview).mockReturnValue({
    ...state,
    authorityError: 'Your saved setup has expired. Update the saved setup to continue.',
    authorityRequest: {
      status: 'pending',
      originalFilename: 'saved.pdf',
      requestedCapabilities: ['admin'],
      delegatableCapabilities: ['admin'],
      requestedExpiresAt: '2020-10-14T00:00:00Z',
    },
  } as never);
  view.rerender(
    <MemoryRouter>
      <SignupReview />
    </MemoryRouter>,
  );
  expect(screen.queryByLabelText('Supporting document')).toBeNull();
  expect(screen.getByRole('alert').textContent).toMatch(/saved setup has expired/);
  fireEvent.click(screen.getByRole('button', { name: 'Update saved setup' }));
  expect(state.resetAuthorityRequest).toHaveBeenCalledTimes(1);
  vi.mocked(useReview).mockReturnValue({
    ...state,
    authorityError: 'Your saved setup uses previous permissions or an expiry. Update the saved setup to continue.',
    authorityRequest: {
      status: 'pending',
      requestedCapabilities: ['admin'],
      delegatableCapabilities: ['admin'],
      requestedExpiresAt: null,
    },
  } as never);
  view.rerender(
    <MemoryRouter>
      <SignupReview />
    </MemoryRouter>,
  );
  expect(screen.getByRole('alert').textContent).toMatch(/previous permissions/);
  expect(screen.getByRole('button', { name: 'Complete company setup' }).hasAttribute('disabled')).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Update saved setup' }));
  expect(state.resetAuthorityRequest).toHaveBeenCalledTimes(2);
  expect(state.completeSignup).not.toHaveBeenCalled();

  vi.mocked(useReview).mockReturnValue({ ...state, authorityReady: true, canCompleteSignup: true } as never);
  view.rerender(
    <MemoryRouter>
      <SignupReview />
    </MemoryRouter>,
  );
  expect(screen.queryByLabelText('Supporting document')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Complete company setup' }));
  expect(state.completeSignup).toHaveBeenCalledTimes(1);
  view.unmount();
  vi.mocked(useReview).mockReturnValue({
    ...state,
    isCompany: false,
    canCompleteSignup: true,
  } as never);
  const personalReview = render(
    <MemoryRouter>
      <SignupReview />
    </MemoryRouter>,
  );
  expect(screen.getByRole('heading', { name: 'Review & confirm' })).toBeTruthy();
  expect(screen.queryByText('Financial profile')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Complete signup' }));
  expect(state.completeSignup).toHaveBeenCalledTimes(2);
  personalReview.unmount();
  const revoked = {
    ...APPOINTMENT,
    source: 'initial' as const,
    status: 'revoked' as const,
    isEffective: false,
    revokedAt: '2026-10-14T00:00:00Z',
    declarationVersion: COMPANY_SIGNUP_DECLARATION_VERSION,
    declarationText: COMPANY_SIGNUP_DECLARATION,
  };
  expect(appointmentReceipt(revoked)).toBe(true);
  expect(appointmentReceipt({ ...revoked, source: 'invitation' })).toBe(false);
  expect(appointmentReceipt({ ...revoked, declarationText: 'Changed terms' })).toBe(false);
  for (const earlier of COMPANY_SIGNUP_DECLARATIONS.slice(0, -1)) {
    const earlierDeclaration = { declarationVersion: earlier.version, declarationText: earlier.text };
    expect(appointmentReceipt({ ...revoked, ...earlierDeclaration })).toBe(true);
    expect(appointmentReceipt({ ...revoked, ...earlierDeclaration, source: 'invitation' })).toBe(false);
  }
  expect(
    appointmentReceipt({
      ...revoked,
      declarationVersion: COMPANY_AUTHORITY_DECLARATION_VERSION,
      declarationText: COMPANY_AUTHORITY_DECLARATION,
    }),
  ).toBe(true);
});
