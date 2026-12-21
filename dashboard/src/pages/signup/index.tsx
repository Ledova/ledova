import {
  AuthLayout,
  AuthHeader,
  AuthCard,
  AuthInput,
  AuthDivider,
  authFieldClass,
  AuthSubmit,
  AuthAlert,
  AuthField,
  AUTH_LINK_CLASS,
} from '@components/auth';
import { SIGNIN_PATH, SIGNUP_PATHS } from '@utils/paths';
import { Link, useNavigate } from 'react-router-dom';
import { EnvelopeIcon, LockIcon, UserIcon } from '@phosphor-icons/react';

import { FIELD_LIMITS, SIGNUP_INVITE_ONLY_NOTICE, useAuth, useSignupUser } from '@ledova/shared';
import { YourAccount } from './YourAccount';
import { PasswordToggle } from '@components/PasswordToggle';
import { ICON_MD } from '@components/iconSizes';
import { ErrorSummary } from '@components/ErrorSummary';
import { useFieldErrorSummary } from '@hooks/useErrorSummary';

function emailRefusal(sentence: string) {
  if (!/already registered/i.test(sentence)) return sentence;
  const lead = sentence.split('Please')[0].trim().replace(/\.$/, '');
  return (
    <>
      {`${lead}. Please `}
      <Link to={SIGNIN_PATH} className="underline hover:text-error-light">
        sign in
      </Link>
      {', '}
      <Link to="/reset-password" className="underline hover:text-error-light">
        recover this account
      </Link>
      {' or use a different email.'}
    </>
  );
}

export default function SignupUser() {
  const navigate = useNavigate();
  const {
    form,
    errors,
    generalError,
    isLoading,
    showPassword,
    passwordValidation,
    setFieldValue,
    togglePassword,
    handleSubmit,
  } = useSignupUser((email) => localStorage.setItem('signup_email', email));

  const { isAuthenticated, isSignupInviteOnly } = useAuth();
  const reported = useFieldErrorSummary(generalError ? {} : errors, ['email', 'password']);
  const email = reported.field('email');
  const password = reported.field('password');

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    await handleSubmit(() => {
      navigate(SIGNUP_PATHS.emailConfirmation);
    });
    reported.reported();
  };

  if (isAuthenticated) return <YourAccount />;

  return (
    <AuthLayout>
      <AuthHeader title="Create your account" icon={<UserIcon size={ICON_MD} className="text-text-muted" />}>
        {isSignupInviteOnly && <p className="text-sm text-text-muted mt-2">{SIGNUP_INVITE_ONLY_NOTICE}</p>}
      </AuthHeader>

      <AuthCard>
        <form noValidate onSubmit={handleSignUp} className="space-y-6">
          <ErrorSummary {...reported.summary} />
          {generalError && <AuthAlert>{generalError}</AuthAlert>}

          <AuthField
            id={email.id}
            label="Email"
            icon={<EnvelopeIcon size={ICON_MD} className="text-text-subtle" />}
            error={
              email.error && (
                <>
                  {errors.email.map((error, index) => (
                    <span key={index}>
                      {index > 0 && ' '}
                      {emailRefusal(error)}
                    </span>
                  ))}
                </>
              )
            }
          >
            <AuthInput
              type="email"
              name="email"
              maxLength={FIELD_LIMITS.EMAIL}
              value={form.email}
              onChange={(e) => setFieldValue('email', e.target.value)}
              placeholder="you@example.com"
              required
              invalid={!!email.error}
              disabled={isLoading}
            />
          </AuthField>

          <AuthField
            id={password.id}
            label="Password"
            icon={<LockIcon size={ICON_MD} className="text-text-subtle" />}
            error={password.error}
            below={<PasswordRules password={form.password} validation={passwordValidation} />}
          >
            <AuthInput
              type={showPassword ? 'text' : 'password'}
              name="password"
              maxLength={FIELD_LIMITS.PASSWORD}
              value={form.password}
              onChange={(e) => setFieldValue('password', e.target.value)}
              className={authFieldClass(
                (!passwordValidation.lengthValid || !passwordValidation.notNumeric) && form.password,
                'pl-10 pr-12',
                false,
                'focus:ring-brand-mid',
              )}
              placeholder="••••••••"
              required
              invalid={!!password.error}
              disabled={isLoading}
            />
            <PasswordToggle shown={showPassword} onClick={togglePassword} disabled={isLoading} />
          </AuthField>

          <AuthSubmit busy={isLoading} busyLabel="Creating account…">
            Continue
          </AuthSubmit>
        </form>
      </AuthCard>

      <AuthDivider />

      <div className="text-center">
        <p className="text-sm text-text-subtle">
          Already have an account?{' '}
          <Link to={SIGNIN_PATH} className={AUTH_LINK_CLASS}>
            Sign in
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}

function PasswordRules({
  password,
  validation,
}: {
  password: string;
  validation: { lengthValid: boolean; notNumeric: boolean };
}) {
  const rules = [
    ['Be at least 8 characters long', validation.lengthValid],
    ['Not be entirely numeric', validation.notNumeric],
  ] as const;
  return (
    <div>
      <p className="text-xs font-medium text-text-body mb-2">New passwords must:</p>
      <ul className="space-y-1">
        {rules.map(([rule, met]) => (
          <li key={rule} className="flex items-center space-x-2 text-xs">
            <div className={`w-1.5 h-1.5 rounded-full ${password && !met ? 'bg-error-light' : 'bg-text-subtle'}`} />
            <span className={password && !met ? 'text-error-light' : 'text-text-muted'}>{rule}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
