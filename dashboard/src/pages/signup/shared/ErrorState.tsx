import { PageAction } from '@components/Page';
import { AuthLayout } from '@components/auth';

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry: () => void;
}

export function ErrorState({
  title = 'Error loading data',
  message = 'We encountered an issue while loading required data.',
  onRetry,
}: ErrorStateProps) {
  return (
    <AuthLayout>
      <div className="mx-auto w-full max-w-md py-8 text-center">
        <h2 className="text-lg font-light mb-4 text-error-light">{title}</h2>
        <p className="text-text-muted mb-4">{message}</p>
        <PageAction primary onClick={onRetry} label="Try again" />
      </div>
    </AuthLayout>
  );
}
