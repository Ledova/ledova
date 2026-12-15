import { Link } from 'react-router-dom';
import { PASSWORD_RESET_PATH } from '@utils/paths';
import { AUTH_LINK_CLASS } from './classes';

const promptClass = 'flex flex-wrap items-center justify-center gap-x-1 text-sm text-text-subtle';
const actionClass = `${AUTH_LINK_CLASS} inline-flex min-h-11 items-center`;

export function AuthRecovery() {
  return (
    <p className={promptClass}>
      <span>Can&apos;t sign in?</span>
      <Link to={PASSWORD_RESET_PATH} className={actionClass}>
        Reset password
      </Link>
    </p>
  );
}

export function AuthResendCode({
  disabled,
  sending,
  onClick,
}: {
  disabled: boolean;
  sending: boolean;
  onClick: () => void;
}) {
  return (
    <p className={promptClass}>
      <span>Didn&apos;t get a code?</span>
      <button
        type="button"
        className={actionClass}
        disabled={disabled || sending}
        aria-busy={sending}
        onClick={onClick}
      >
        {sending ? 'Sending…' : 'Resend code'}
      </button>
    </p>
  );
}
