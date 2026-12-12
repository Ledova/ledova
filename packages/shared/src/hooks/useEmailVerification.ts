import { useState } from 'react';

import { SIGNUP_NETWORK_ERROR } from '../constants/business/signup';
import { EMAIL_CONFIRMATION_VALIDATION } from '../constants/utilities';
import { resendVerificationCode, verifyEmail } from '../services/auth';
import type { FormErrors } from '../types';
import { describeFailure, readApiError } from '../utils/errors';
import { formatVerificationToken, validateEmailConfirmation } from '../utils/validation';
import { useApiClient } from './useApiClient';

type Verification = Awaited<ReturnType<typeof verifyEmail>>;

let heldSignup: { email: string; password: string } | null = null;

export function holdSignupPassword(email: string, password: string) {
  heldSignup = { email: email.trim().toLowerCase(), password };
}

const heldPassword = (email: string) =>
  heldSignup && email && heldSignup.email === email.trim().toLowerCase() ? heldSignup.password : '';

const EMAIL_VERIFICATION_FIELDS = ['token', 'password'] as const;
const WRONG_CODE = 'That code is wrong or has expired. Use the code in the latest email, or resend it.';

export function useEmailVerification(email: string, onVerified: (verification: Verification) => Promise<void> | void) {
  const apiClient = useApiClient();
  const [verificationCode, setVerificationCode] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [generalError, setGeneralError] = useState<string>('');
  const [successMessage, setSuccessMessage] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const held = heldPassword(email);
  const needsPassword = Boolean(email) && !held;

  const handleVerify = async (onSuccess: () => void) => {
    const validation = validateEmailConfirmation(verificationCode, EMAIL_CONFIRMATION_VALIDATION.TOKEN_LENGTH);

    const problems: FormErrors = {};
    if (!validation.isValid) {
      problems.token = [`Please enter a valid ${EMAIL_CONFIRMATION_VALIDATION.TOKEN_LENGTH}-digit verification code`];
    }
    const credential = held || password;
    if (!credential.trim()) problems.password = ['Enter your current password.'];
    if (Object.keys(problems).length) {
      setErrors(problems);
      return;
    }

    setIsLoading(true);
    setGeneralError('');
    setErrors({});

    try {
      const verification = await verifyEmail(apiClient, {
        email,
        token: formatVerificationToken(verificationCode),
        password: credential,
      });

      heldSignup = null;
      setPassword('');
      await onVerified(verification);

      onSuccess();
    } catch (error: unknown) {
      console.error(`Email verification failed: ${describeFailure(error)}`);
      const reading = readApiError(error, {
        fallback: 'We could not check your code. Please try again.',
        displayedFields: EMAIL_VERIFICATION_FIELDS,
        unanswered: SIGNUP_NETWORK_ERROR,
      });
      if (reading.fieldErrors?.password) heldSignup = null;
      const fieldErrors =
        held && reading.fieldErrors?.token ? { ...reading.fieldErrors, token: [WRONG_CODE] } : reading.fieldErrors;
      setGeneralError(reading.generalError ?? '');
      setErrors(fieldErrors ?? {});
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend = async () => {
    setIsResending(true);
    setSuccessMessage('');
    setGeneralError('');

    try {
      await resendVerificationCode(apiClient, { email });
      setSuccessMessage('Verification code sent! Please check your email.');
      setVerificationCode('');
    } catch (error) {
      console.error(`Failed to resend verification code: ${describeFailure(error)}`);
      setGeneralError('Failed to resend code. Please try again.');
    } finally {
      setIsResending(false);
    }
  };

  return {
    email,
    verificationCode,
    password,
    needsPassword,
    errors,
    generalError,
    successMessage,
    isLoading,
    isResending,
    setVerificationCode,
    setPassword,
    handleVerify,
    handleResend,
  };
}
