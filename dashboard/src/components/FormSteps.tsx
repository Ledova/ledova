import { useLayoutEffect, useRef } from 'react';

export function FormSteps({
  label,
  steps,
  current,
  onSelect,
  reachable,
}: {
  label: string;
  steps: readonly { id: string; label: string }[];
  current: string;
  onSelect?: (id: string) => void;
  reachable?: (id: string) => boolean;
}) {
  const previous = useRef(current);
  const selected = useRef<string | null>(null);
  const active = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (previous.current === current) return;
    previous.current = current;
    if (onSelect && selected.current !== current) return;
    selected.current = null;
    active.current?.focus({ preventScroll: true });
    if (!onSelect) active.current?.scrollIntoView?.({ block: 'start' });
  }, [current, onSelect]);
  return (
    <ol aria-label={label} className="flex flex-wrap gap-2 sm:grid sm:auto-cols-fr sm:grid-flow-col sm:gap-3">
      {steps.map((step, index) => {
        const here = current === step.id;
        const layout = 'flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center';
        const content = (
          <>
            <span
              aria-hidden="true"
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-medium ${here ? 'bg-brand-mid text-white' : 'bg-surface-tertiary text-text-muted'}`}
            >
              {index + 1}
            </span>
            <span className="text-xs font-medium break-words sm:text-sm sm:[overflow-wrap:anywhere]">
              <span className="sr-only">{index + 1}. </span>
              {step.label}
            </span>
          </>
        );
        return (
          <li
            key={step.id}
            aria-current={here ? 'step' : undefined}
            className={`min-w-min flex-1 border-b-2 sm:min-w-0 pb-3 ${here ? 'border-brand-mid text-text-primary' : 'border-border-subtle text-text-muted'}`}
          >
            {onSelect && !here ? (
              <button
                type="button"
                aria-label={`${index + 1}. ${step.label}`}
                disabled={!(reachable?.(step.id) ?? true)}
                onClick={() => {
                  selected.current = step.id;
                  onSelect(step.id);
                }}
                className={`${layout} w-full rounded-md text-left transition-colors enabled:hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-50`}
              >
                {content}
              </button>
            ) : (
              <div
                ref={here ? active : undefined}
                tabIndex={here ? -1 : undefined}
                className={`${layout} scroll-mt-16 lg:scroll-mt-4 focus:outline-none`}
              >
                {content}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
