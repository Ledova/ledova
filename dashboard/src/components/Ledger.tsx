import { useContext, useId, useState, type ReactNode, type Ref } from 'react';
import { Link } from 'react-router-dom';
import { CaretRightIcon } from '@phosphor-icons/react';
import { formatDate, type ShowMoreProps } from '@ledova/shared';
import { InSignedInFrame } from './InSignedInFrame';
import { PageAction } from './Page';

export function Section({
  title,
  headingRef,
  children,
}: {
  title: string;
  headingRef?: Ref<HTMLHeadingElement>;
  children: ReactNode;
}) {
  const inFrame = useContext(InSignedInFrame);
  return (
    <section
      className={`flex flex-col border border-border bg-surface-raised p-4 [&_p:not(.flex,.text-right,.truncate)]:max-w-prose ${inFrame ? 'min-w-0 gap-4 rounded-2xl sm:p-6' : 'gap-2 rounded-xl sm:p-5'}`}
    >
      <h2
        ref={headingRef}
        tabIndex={headingRef ? -1 : undefined}
        className="break-words font-display text-xl tracking-[-0.01em] text-text-primary focus:outline-none"
      >
        {title}
      </h2>
      {children}
    </section>
  );
}

export function LinkRow({
  to,
  state,
  onNavigate,
  onClick,
  label,
  context,
  figure,
  aside,
  disabled = false,
  children,
}: {
  label: string;
  context?: string;
  figure?: ReactNode;
  aside?: ReactNode;
  disabled?: boolean;
  children?: ReactNode;
} & (
  | { to: string; state?: Record<string, string | undefined>; onClick?: never; onNavigate?: () => void }
  | { onClick: () => void; to?: never; state?: never; onNavigate?: never }
)) {
  const className = `min-w-0 break-words text-left font-medium text-text-primary after:absolute after:inset-0 ${disabled ? 'cursor-not-allowed' : 'group-hover:text-brand-light'}`;
  const content = (
    <>
      {label}
      {context && (
        <>
          {' '}
          <span className="sr-only">({context})</span>
        </>
      )}
    </>
  );
  const link = onClick ? (
    <button type="button" className={className} disabled={disabled} onClick={onClick}>
      {content}
    </button>
  ) : (
    <Link
      to={to}
      state={state}
      onClick={(event) => {
        if (disabled) event.preventDefault();
        else onNavigate?.();
      }}
      onAuxClick={(event) => {
        if (disabled) event.preventDefault();
      }}
      aria-disabled={disabled || undefined}
      className={className}
    >
      {content}
    </Link>
  );
  return (
    <div
      className={`group relative flex items-center justify-between gap-4 py-3 text-sm ${disabled ? 'opacity-50' : ''}`}
    >
      <div className="min-w-0 flex-1">
        {figure ? (
          <div className="flex items-baseline justify-between gap-3">
            {link}
            {figure}
          </div>
        ) : (
          link
        )}
        {children}
      </div>
      {aside}
      <CaretRightIcon
        aria-hidden="true"
        className={`shrink-0 text-text-muted ${disabled ? '' : 'group-hover:text-brand-light'}`}
      />
    </div>
  );
}

export function MoreToggle({
  open,
  controls,
  disabled = false,
  onToggle,
  children,
}: {
  open: boolean;
  controls: string;
  disabled?: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={controls}
      disabled={disabled}
      onClick={onToggle}
      className="relative w-fit text-left text-sm text-brand-light after:absolute after:inset-x-0 after:-inset-y-3 hover:underline disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:no-underline"
    >
      {children}
    </button>
  );
}

export function ShowMore({ show, hide, defaultOpen = false, children }: ShowMoreProps) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <>
      <MoreToggle open={open} controls={id} onToggle={() => setOpen((shown) => !shown)}>
        {open ? hide : show}
      </MoreToggle>
      <div id={id} hidden={!open} className="flex flex-col gap-3">
        {children}
      </div>
    </>
  );
}

export function Rows({ children }: { children: ReactNode }) {
  return <dl className="divide-y divide-border-subtle">{children}</dl>;
}

export function Fact({
  label,
  numeric = false,
  children,
}: {
  label: ReactNode;
  numeric?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0 space-y-1">
      <dt className="text-sm text-text-muted">{label}</dt>
      <dd className={`break-words text-sm font-medium${numeric ? ' tabular-nums' : ''}`}>{children}</dd>
    </div>
  );
}

export function LedgerDateRow({
  record,
  applied = false,
}: {
  record: { effectiveOn: string | null; companyEventOn: string | null; registerEntry?: string | null };
  applied?: boolean;
}) {
  if (!record.effectiveOn || record.effectiveOn === record.companyEventOn || (applied && !record.registerEntry))
    return null;
  return <Row label="Ledger date">{formatDate(record.effectiveOn)}</Row>;
}

export function Row({ label, inline = false, children }: { label: string; inline?: boolean; children: ReactNode }) {
  if (inline)
    return (
      <div className="flex min-w-0 items-baseline justify-between gap-4 py-3">
        <dt className="shrink-0 text-sm text-text-muted">{label}</dt>
        <dd className="min-w-0 break-words text-right text-sm tabular-nums text-text-primary">{children}</dd>
      </div>
    );
  return (
    <div className="grid min-w-0 gap-1 py-3 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)] sm:gap-6">
      <dt className="min-w-0 break-words text-sm text-text-muted">{label}</dt>
      <dd className="min-w-0 break-words text-sm tabular-nums text-text-primary">{children}</dd>
    </div>
  );
}

type Tone = 'waiting' | 'moving' | 'done' | 'closed';

const MARKS: Record<Tone, string> = {
  waiting: 'border border-text-muted',
  moving: 'bg-brand-mid/50',
  done: 'bg-brand-mid',
  closed: 'bg-text-muted',
};

export function Status({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden="true" className={`h-2 w-2 flex-shrink-0 rounded-full ${MARKS[tone]}`} />
      <span>{children}</span>
    </span>
  );
}

export function Outcome({ children }: { children?: ReactNode }) {
  return (
    <p role="status" className="flex items-baseline gap-2 text-sm text-text-primary empty:sr-only">
      {children ? (
        <>
          <span aria-hidden="true" className={`h-2 w-2 flex-shrink-0 translate-y-[-1px] rounded-full ${MARKS.done}`} />
          <span>{children}</span>
        </>
      ) : null}
    </p>
  );
}

export function Failure({ id, children }: { id?: string; children?: ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="text-sm text-error-light">
      {children}
    </p>
  );
}

export function Loading({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="py-3 text-sm text-text-muted">
      {children}
    </p>
  );
}

export function LoadError({
  retry,
  busy = false,
  children,
}: {
  retry: () => unknown;
  busy?: boolean;
  children: ReactNode;
}) {
  const sentence = useId();
  return (
    <div role="alert" className="flex flex-col gap-3 py-3">
      <p id={sentence} className="text-sm text-text-primary">
        {children}
      </p>
      <div className="flex justify-end">
        <PageAction label="Try again" describedBy={sentence} onClick={() => void retry()} disabled={busy} />
      </div>
    </div>
  );
}

export function QueryLoadError({
  query,
  children,
}: {
  query: { refetch: () => unknown; isFetching: boolean };
  children: ReactNode;
}) {
  return (
    <LoadError retry={() => query.refetch()} busy={query.isFetching}>
      {children}
    </LoadError>
  );
}
