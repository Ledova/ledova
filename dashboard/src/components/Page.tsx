import { useContext, useEffect, useId, useMemo, useState, type MouseEvent, type ReactNode, type Ref } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate, type To } from 'react-router-dom';
import { ArrowLeftIcon } from '@phosphor-icons/react';
import { PageActionsTarget, PageBack, PageTitle, type PageBackLink } from './PageTitle';
import { InSignedInFrame } from './InSignedInFrame';
import { PhoneBar } from './PhoneBar';
import { ICON_MD } from './iconSizes';
import { returnsInApp } from '@utils/destinations';
import { useTabTitle } from '@hooks/useTabTitle';

interface PageProps {
  actions?: ReactNode;
  links?: ReactNode;
  back?: Partial<PageBackLink>;
  documentTitle?: string;
  lede?: string;
  loading?: boolean;
  narrow?: boolean;
  children?: ReactNode;
}

export function Page({
  actions,
  links,
  back,
  documentTitle,
  lede,
  loading = false,
  narrow = false,
  children,
}: PageProps) {
  const title = useContext(PageTitle);
  const parent = useContext(PageBack);
  const link = { ...parent, ...back };
  const inFrame = useContext(InSignedInFrame);
  const ledeId = useId();
  const [actionsTarget, setActionsTarget] = useState<HTMLDivElement | null>(null);
  const tabTitle = documentTitle ?? title;
  const bar = useContext(PhoneBar);
  const inBar = inFrame && bar.phone;
  const { setTitle, setBack } = bar;
  const arrow = link.to && link.label ? { to: link.to, label: link.label, state: link.state } : null;
  useTabTitle(tabTitle);
  useEffect(() => {
    if (!inBar || !title) return;
    setTitle(title);
    return () => setTitle(null);
  }, [inBar, title, setTitle]);
  const backState = JSON.stringify(link.state);
  useEffect(() => {
    if (!inBar || !link.to || !link.label) return;
    setBack({ to: link.to, label: link.label, state: link.state });
    return () => setBack(null);
  }, [inBar, link.to, link.label, backState, setBack]);
  const heading = (className: string) => (
    <h1 tabIndex={-1} aria-describedby={lede ? ledeId : undefined} className={className}>
      {title}
    </h1>
  );
  const ledeText = lede && (
    <p id={ledeId} className="max-w-prose break-words text-sm text-text-muted">
      {lede}
    </p>
  );
  const desktopHeading = heading('font-display text-3xl tracking-[-0.01em] text-text-primary focus:outline-none');

  return (
    <PageActionsTarget.Provider value={inBar ? bar.actions : actionsTarget}>
      <div
        className={`${inFrame ? 'ml-0' : 'mx-auto'} ${narrow ? 'max-w-4xl' : inFrame ? 'max-w-7xl' : 'max-w-6xl'} ${inBar ? 'pt-4' : ''} flex w-full min-w-0 flex-col gap-4 px-4 pb-16 sm:gap-5 sm:px-6 md:gap-6 lg:px-8`}
      >
        {inBar ? (
          <>
            {heading('sr-only')}
            {links}
            {ledeText}
            {bar.actions && actions && createPortal(actions, bar.actions)}
          </>
        ) : (
          <header>
            <div className="flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2">
              {arrow ? (
                <div className="flex min-w-0 items-center gap-2">
                  <BackArrow link={arrow} className="-ml-2" />
                  {desktopHeading}
                </div>
              ) : (
                desktopHeading
              )}
              <div ref={setActionsTarget} className="flex flex-wrap items-center gap-2 empty:hidden">
                {links}
                {actions}
              </div>
            </div>
            {ledeText}
          </header>
        )}
        {loading ? (
          <div role="status" aria-label="Loading" className="flex items-center justify-center py-20">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-subtle border-t-brand" />
          </div>
        ) : (
          children
        )}
      </div>
    </PageActionsTarget.Provider>
  );
}

export function BackArrow({ link, className = '' }: { link: PageBackLink; className?: string }) {
  const navigate = useNavigate();
  const { key } = useLocation();
  const inApp = useMemo(() => returnsInApp(), [key]);
  return (
    <Link
      to={link.to}
      state={link.state}
      aria-label={inApp ? 'Back' : link.label}
      onClick={(event) => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        if (!returnsInApp()) return;
        event.preventDefault();
        void navigate(-1);
      }}
      className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-text-muted transition-colors hover:bg-surface-tertiary hover:text-text-primary ${className}`}
    >
      <ArrowLeftIcon size={ICON_MD} />
    </Link>
  );
}

export function PageActions({ children }: { children: ReactNode }) {
  const target = useContext(PageActionsTarget);
  return target ? createPortal(children, target) : null;
}

interface ActionContent {
  label: string;
  context?: string;
  primary?: boolean;
}

type PageActionProps = ActionContent & {
  ref?: Ref<HTMLButtonElement>;
  describedBy?: string;
  destructive?: boolean;
  busy?: boolean;
  busyLabel?: string;
  disabled?: boolean;
} & ({ type: 'submit'; form?: string; onClick?: never } | { type?: 'button'; form?: never; onClick: () => void });

const ACTION_LOOKS = {
  primary: 'border-brand-mid bg-brand-mid text-white hover:bg-brand',
  destructive: 'border-error bg-error text-white hover:bg-error-dark',
  plain: 'border-border text-text-primary hover:bg-surface-tertiary',
};

const actionClass = (look: string) =>
  `inline-flex min-h-11 min-w-11 w-fit max-w-full items-center justify-center text-center [overflow-wrap:anywhere] rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-0 ${look}`;

function ActionText({ label, context }: Omit<ActionContent, 'primary'>) {
  return (
    <>
      <span>{label}</span>
      {context && (
        <>
          {' '}
          <span className="sr-only">({context})</span>
        </>
      )}
    </>
  );
}

export function PageAction({
  ref,
  label,
  context,
  describedBy,
  primary = false,
  destructive = false,
  busy = false,
  busyLabel,
  disabled = false,
  type = 'button',
  form,
  onClick,
}: PageActionProps) {
  const look = destructive ? ACTION_LOOKS.destructive : primary ? ACTION_LOOKS.primary : ACTION_LOOKS.plain;
  return (
    <button
      ref={ref}
      type={type}
      form={form}
      onClick={onClick}
      disabled={disabled || busy}
      aria-describedby={describedBy}
      className={actionClass(look)}
    >
      <ActionText label={busy && busyLabel ? busyLabel : label} context={context} />
    </button>
  );
}

interface PageLinkProps extends ActionContent {
  to: To;
  state?: unknown;
  disabled?: boolean;
  onClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
}

export function PageLink({ label, context, primary = false, to, state, disabled = false, onClick }: PageLinkProps) {
  if (disabled)
    return <PageAction label={label} context={context} primary={primary} disabled onClick={() => undefined} />;
  return (
    <Link
      to={to}
      state={state}
      onClick={onClick}
      className={actionClass(primary ? ACTION_LOOKS.primary : ACTION_LOOKS.plain)}
    >
      <ActionText label={label} context={context} />
    </Link>
  );
}

export function Actions({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center justify-end gap-2">{children}</div>;
}

export function FormActions({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border-subtle pt-4 empty:hidden">
      {children}
    </div>
  );
}

export function OutputActions(props: {
  target: unknown;
  context: string;
  busy: 'preview' | 'download' | null;
  blocked: boolean;
  download: () => Promise<void>;
  previewRef?: Ref<HTMLButtonElement>;
}) {
  const { target, context, busy, blocked, download, previewRef } = props;
  const common = { primary: true, context, disabled: blocked };
  return target ? (
    <PageAction
      {...common}
      key="download"
      label="Download"
      busy={busy === 'download'}
      busyLabel="Downloading…"
      onClick={() => void download()}
    />
  ) : (
    <PageAction
      {...common}
      key="preview"
      ref={previewRef}
      type="submit"
      label="Preview"
      busy={busy === 'preview'}
      busyLabel="Preparing preview…"
    />
  );
}
