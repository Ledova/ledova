import { FIELD_LIMITS } from '@ledova/shared';
import {
  AuthCard,
  AuthInput,
  AuthDivider,
  authFieldClass,
  AuthSubmit,
  AuthAlert,
  AuthBack,
  AuthField,
  AUTH_LINK_CLASS,
} from '@components/auth';
import { KeyIcon, LockIcon, CheckCircleIcon } from '@phosphor-icons/react';
import type { FormErrors } from '@ledova/shared';
import { ICON_MD } from '@components/iconSizes';
import { ErrorSummary } from '@components/ErrorSummary';
import { useFieldErrorSummary } from '@hooks/useErrorSummary';
import { Link } from 'react-router-dom';
import { PASSWORD_RESET_PATH, SIGNIN_PATH } from '@utils/paths';

interface EmailConfirmationFormProps {
  verificationCode: string;
  password: string;
  needsPassword: boolean;
  errors: FormErrors;
  generalError: string;
  successMessage: string;
  isLoading: boolean;
  isResending: boolean;
  setVerificationCode: (code: string) => void;
  setPassword: (password: string) => void;
  onSubmit: (e: React.FormEvent) => Promise<void>;
  onResendCode: () => void;
  onBack: () => void;
}

export function EmailConfirmationForm({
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
  onSubmit,
  onResendCode,
  onBack,
}: EmailConfirmationFormProps) {
  const reported = useFieldErrorSummary(generalError ? {} : errors, needsPassword ? ['token', 'password'] : ['token']);
  const token = reported.field('token');
  const credential = reported.field('password');
  return (
    <>
      <AuthCard>
        <form noValidate onSubmit={(event) => void onSubmit(event).then(reported.reported)} className="space-y-6">
          <ErrorSummary {...reported.summary} />
          {generalError && <AuthAlert>{generalError}</AuthAlert>}

          {successMessage && (
            <div className="border border-success-dark rounded-lg p-4">
              <div className="flex items-start">
                <div className="flex-shrink-0">
                  <CheckCircleIcon size={ICON_MD} className="text-success-light" />
                </div>
                <div className="ml-3">
                  <p className="text-sm text-success-light" role="status">
                    {successMessage}
                  </p>
                </div>
              </div>
            </div>
          )}

          <AuthField
            id={token.id}
            label="Verification code"
            icon={<KeyIcon size={ICON_MD} className="text-text-subtle" />}
            error={token.error}
          >
            <AuthInput
              type="text"
              name="token"
              value={verificationCode}
              onChange={(e) => setVerificationCode(e.target.value)}
              className={authFieldClass(errors.token, 'pl-10 pr-3', false)}
              placeholder="Enter verification code"
              required
              invalid={!!token.error}
              disabled={isLoading}
              maxLength={FIELD_LIMITS.VERIFICATION_CODE}
            />
          </AuthField>

          {needsPassword && (
            <AuthField
              id={credential.id}
              label="Current password"
              icon={<LockIcon size={ICON_MD} className="text-text-subtle" />}
              error={credential.error}
            >
              <AuthInput
                type="password"
                name="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                maxLength={FIELD_LIMITS.PASSWORD}
                required
                invalid={!!credential.error}
                disabled={isLoading}
              />
            </AuthField>
          )}

          <AuthSubmit busy={isLoading} busyLabel="Verifying…">
            Verify
          </AuthSubmit>
        </form>
      </AuthCard>

      <AuthDivider />

      <div className="text-center space-y-3">
        <p className="text-sm text-text-subtle">
          Forgot your password?{' '}
          <Link to={PASSWORD_RESET_PATH} className={AUTH_LINK_CLASS}>
            Reset it
          </Link>
        </p>
        <p className="text-sm text-text-subtle">
          Already reset it?{' '}
          <Link to={SIGNIN_PATH} className={AUTH_LINK_CLASS}>
            Sign in
          </Link>
        </p>
        <p className="text-sm text-text-subtle">
          Didn&apos;t receive the code?{' '}
          <button type="button" onClick={onResendCode} disabled={isResending || isLoading} className={AUTH_LINK_CLASS}>
            {isResending ? 'Sending…' : 'Resend'}
          </button>
        </p>
        <p className="text-sm text-text-subtle">
          <AuthBack onClick={onBack} disabled={isLoading || isResending} />
        </p>
      </div>
    </>
  );
}
