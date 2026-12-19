import { AuthDivider } from './AuthDivider';
import { AUTH_LINK_CLASS } from './classes';

export function AuthBack({ onClick, disabled = false }: { onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={AUTH_LINK_CLASS}>
      Go back
    </button>
  );
}

export function AuthBackFooter({ onClick, disabled = false }: { onClick?: () => void; disabled?: boolean }) {
  return (
    <>
      <AuthDivider />
      <div className="text-center">
        {onClick && (
          <p className="text-sm text-text-subtle">
            <AuthBack onClick={onClick} disabled={disabled} />
          </p>
        )}
      </div>
    </>
  );
}
