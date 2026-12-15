import { Link } from 'react-router-dom';
import { PASSWORD_RESET_PATH } from '@utils/paths';
import { AUTH_LINK_CLASS } from './classes';

export function AuthRecovery() {
  return (
    <p className="flex flex-wrap items-center justify-center gap-x-1 text-sm text-text-subtle">
      <span>Can&apos;t sign in?</span>
      <Link to={PASSWORD_RESET_PATH} className={`${AUTH_LINK_CLASS} inline-flex min-h-11 items-center`}>
        Reset password
      </Link>
    </p>
  );
}
