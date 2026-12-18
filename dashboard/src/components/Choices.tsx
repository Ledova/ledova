import { useId } from 'react';
import type { ChoicesProps } from '@ledova/shared';

export function Choices<T extends string>({ legend, options, value, onChange, disabled = false }: ChoicesProps<T>) {
  const name = useId();
  return (
    <fieldset disabled={disabled} className="min-w-0 text-sm text-text-primary">
      <legend>{legend}</legend>
      <div className="mt-1 flex flex-col">
        {options.map(([option, label]) => (
          <label key={option} className="flex min-h-11 items-center gap-2 sm:min-h-9">
            <input
              type="radio"
              name={name}
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
              className="h-4 w-4 accent-brand"
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
