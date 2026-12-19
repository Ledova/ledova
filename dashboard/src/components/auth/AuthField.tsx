import type { ComponentProps, ReactNode } from 'react';
import { Description, Field, Label } from '@headlessui/react';
import { EnvelopeIcon } from '@phosphor-icons/react';
import { FIELD_LIMITS } from '@ledova/shared';
import { ICON_MD } from '@components/iconSizes';
import { AuthInput } from './AuthInput';

export function AuthField({
  id,
  label,
  icon,
  error,
  below,
  children,
}: {
  id?: string;
  label: string;
  icon?: ReactNode;
  error?: ReactNode;
  below?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Field id={id} className="space-y-2">
      <Label className="block text-sm font-medium text-text-body">{label}</Label>
      <div className="relative">
        {icon && <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">{icon}</div>}
        {children}
      </div>
      {below}
      {error && <Description className="text-error-light text-sm mt-1">{error}</Description>}
    </Field>
  );
}

export function AuthEmailField({
  id,
  label = 'Email',
  name = 'email',
  error,
  below,
  ...props
}: {
  id: string;
  label?: string;
  name?: string;
  error?: ReactNode;
  below?: ReactNode;
} & Omit<ComponentProps<typeof AuthInput>, 'type' | 'maxLength' | 'required' | 'invalid'>) {
  return (
    <AuthField
      id={id}
      label={label}
      icon={<EnvelopeIcon size={ICON_MD} className="text-text-subtle" />}
      error={error}
      below={below}
    >
      <AuthInput type="email" name={name} maxLength={FIELD_LIMITS.EMAIL} required invalid={!!error} {...props} />
    </AuthField>
  );
}
