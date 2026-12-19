import { FIELD_BASE } from '@components/fieldClass';
import { PasswordToggle } from '@components/PasswordToggle';
import { Field, TextInput } from '@components/Field';
import { useState, type ReactNode } from 'react';
import { FIELD_LIMITS } from '@ledova/shared';

export function SettingRow({ label, detail, action }: { label?: string; detail?: ReactNode; action: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2 py-3">
      <div className="mr-auto min-w-0 flex-1 basis-32 space-y-1 text-sm">
        {label && <p className="break-words font-medium text-text-primary">{label}</p>}
        {detail && <p className="break-words text-text-muted">{detail}</p>}
      </div>
      {action}
    </div>
  );
}

export function PasswordInput({
  id,
  error,
  label,
  value,
  onChange,
  autoComplete,
  hint,
  disabled,
}: {
  id: string;
  error: string | null;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  hint?: string;
  disabled: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <Field id={id} error={error} label={label} hint={!error && hint}>
      <div className="relative mt-1">
        <TextInput
          className={`${FIELD_BASE} min-h-11 pr-12`}
          type={visible ? 'text' : 'password'}
          maxLength={FIELD_LIMITS.PASSWORD}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete={autoComplete}
          autoCapitalize="none"
          spellCheck={false}
          disabled={disabled}
        />
        <PasswordToggle
          shown={visible}
          field={label.toLowerCase()}
          disabled={disabled}
          onClick={() => setVisible(!visible)}
        />
      </div>
    </Field>
  );
}
