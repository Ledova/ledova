import { EyeIcon, EyeSlashIcon } from '@phosphor-icons/react';
import { ICON_MD } from './iconSizes';

export function PasswordToggle({
  shown,
  field = 'password',
  disabled,
  onClick,
}: {
  shown: boolean;
  field?: string;
  disabled: boolean;
  onClick: () => void;
}) {
  const Icon = shown ? EyeSlashIcon : EyeIcon;
  return (
    <button
      type="button"
      aria-label={`${shown ? 'Hide' : 'Show'} ${field}`}
      className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-text-subtle transition-colors hover:text-text-body"
      disabled={disabled}
      onClick={onClick}
    >
      <Icon size={ICON_MD} />
    </button>
  );
}
