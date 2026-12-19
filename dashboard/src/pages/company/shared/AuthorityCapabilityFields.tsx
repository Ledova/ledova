import { COMPANY_AUTHORITY_CAPABILITIES, type CompanyCapability, type FieldCheck } from '@ledova/shared';

type Scope<S extends string> = { scope: S; values: CompanyCapability[]; set: (values: CompanyCapability[]) => void };

export function AuthorityCapabilityFields<S extends string>({
  actions,
  errorId,
  disabled,
  legends,
  scopes,
  filter = () => true,
  change,
  toggle,
}: {
  actions: FieldCheck;
  errorId: string;
  disabled: boolean;
  legends: Record<S, string>;
  scopes: readonly Scope<S>[];
  filter?: (capability: { value: CompanyCapability; label: string }) => boolean;
  change: (apply: () => void) => void;
  toggle: (values: CompanyCapability[], value: CompanyCapability) => CompanyCapability[];
}) {
  return (
    <div id={actions.id}>
      <div className="grid gap-5 sm:grid-cols-2">
        {scopes.map(({ scope, values, set }) => (
          <fieldset key={scope} disabled={disabled} className="space-y-2">
            <legend className="text-sm font-medium text-text-primary">{legends[scope]}</legend>
            {COMPANY_AUTHORITY_CAPABILITIES.filter(filter).map(({ value, label }) => (
              <label key={value} className="flex items-start gap-2 text-sm text-text-primary">
                <input
                  type="checkbox"
                  className="mt-1 shrink-0"
                  aria-invalid={actions.error ? true : undefined}
                  aria-describedby={actions.error ? errorId : undefined}
                  checked={values.includes(value)}
                  onChange={() => change(() => set(toggle(values, value)))}
                />
                {label}
              </label>
            ))}
          </fieldset>
        ))}
      </div>
      {actions.error && (
        <p id={errorId} className="mt-1 text-sm text-error-light">
          {actions.error}
        </p>
      )}
    </div>
  );
}
