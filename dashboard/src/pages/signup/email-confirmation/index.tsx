import { AuthLayout, AuthHeader } from '@components/auth';
import { ROOT_PATH, SIGNUP_PATHS, SIGNUP_PATH } from '@utils/paths';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth, useEmailVerification } from '@ledova/shared';
import { EnvelopeIcon } from '@phosphor-icons/react';
import { EmailConfirmationForm } from './EmailConfirmationForm';
import { ICON_MD } from '@components/iconSizes';
import { resetSessionQueries } from '@utils/session';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

export default function SignupEmailConfirmation() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const [email] = useState(() => localStorage.getItem('signup_email') || '');
  const {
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
  } = useEmailVerification(email, async () => {
    localStorage.removeItem('signup_email');

    await resetSessionQueries(queryClient);
  });

  const handleSubmitVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    await handleVerify(() => {
      navigate(SIGNUP_PATHS.accountType);
    });
  };

  const handleBack = () => {
    navigate(SIGNUP_PATH);
  };

  if (isAuthenticated) return <Navigate to={ROOT_PATH} replace />;

  return (
    <AuthLayout>
      <AuthHeader title="Verify your email" icon={<EnvelopeIcon size={ICON_MD} className="text-text-muted" />}>
        {email && <p className="text-sm text-text-muted mt-2">Code sent to {email}</p>}
      </AuthHeader>

      <EmailConfirmationForm
        verificationCode={verificationCode}
        password={password}
        needsPassword={needsPassword}
        errors={errors}
        generalError={generalError}
        successMessage={successMessage}
        isLoading={isLoading}
        isResending={isResending}
        setVerificationCode={setVerificationCode}
        setPassword={setPassword}
        onSubmit={handleSubmitVerification}
        onResendCode={handleResend}
        onBack={handleBack}
      />
    </AuthLayout>
  );
}
