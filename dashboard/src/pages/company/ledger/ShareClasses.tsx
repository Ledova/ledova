import { useId, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { generatePath } from 'react-router-dom';
import {
  DESTINATIONS,
  classFacts,
  formatShareCount,
  useClassDeletion,
  type CompanyShareTokenListItem,
  type OrderSubmissionOwner,
  type TokenHoldersResponse,
} from '@ledova/shared';
import { CheckboxField } from '@components/Field';
import { Failure, LinkRow, Outcome, Section } from '@components/Ledger';
import { Actions, PageAction, PageLink } from '@components/Page';
import { Modal } from '@components/Modal';

export function ShareClasses({
  owner,
  company,
  classes,
  registers,
  guard,
  available,
  ready,
  visible,
  blocked,
  canAdd,
  notice,
  onNoticeClear,
  onHeldChange,
}: {
  owner: OrderSubmissionOwner;
  company: string;
  classes: CompanyShareTokenListItem[];
  registers: TokenHoldersResponse[];
  guard: () => void;
  available: boolean;
  ready: boolean;
  visible: boolean;
  blocked: boolean;
  canAdd: boolean;
  notice?: string;
  onNoticeClear: () => void;
  onHeldChange: (held: boolean) => void;
}) {
  const [selected, setSelected] = useState<ReadonlySet<string> | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const rowId = useId();
  const listed = classes.filter((row) => row.companyUuid === company);
  const hasControls = listed.some((row) => row.canDelete);
  const selecting = hasControls && selected !== null;
  const chosen = selected ? listed.filter(({ uuid }) => selected.has(uuid)) : [];
  const deletableCount = chosen.filter((row) => row.canDelete).length;
  const deletion = useClassDeletion({
    owner,
    company,
    classes,
    guard,
    available: available && visible,
    onHeldChange,
    release: flushSync,
  });
  const operation = deletion.removal;
  const locked = blocked || !!operation || !available || !ready;
  if (!visible && selected && !operation) setSelected(null);
  const close = async () => {
    if ((await deletion.close()) && operation?.finished) {
      setSelected(null);
      heading.current?.focus();
    }
  };
  return (
    <div hidden={!visible || !available} className="space-y-4">
      <div hidden={!ready} className="space-y-4">
        <Section
          title="Share classes"
          headingRef={heading}
          actions={
            hasControls && (
              <div className="[&_button]:min-w-11 [&_button]:justify-end">
                <PageAction
                  compact
                  label={selecting ? 'Cancel' : 'Select'}
                  context={selecting ? 'selection' : 'share classes'}
                  disabled={locked}
                  onClick={() => setSelected(selecting ? null : new Set())}
                />
              </div>
            )
          }
        >
          <Outcome>{deletion.outcome || notice}</Outcome>
          {registers.length === 0 ? (
            <p className="text-sm text-text-muted">No share classes yet.</p>
          ) : (
            <ul className="divide-y divide-border-subtle [&_input]:mx-auto [&_input]:size-4 [&_label]:grid [&_label]:min-h-11 [&_label]:grid-cols-[2.75rem_minmax(0,1fr)] [&_label]:gap-3 [&_label:has(:enabled)]:cursor-pointer">
              {selecting && listed.length > 1 && (
                <li>
                  <CheckboxField
                    ref={(input) => {
                      if (input) input.indeterminate = chosen.length > 0 && chosen.length < listed.length;
                    }}
                    label={
                      <span className="flex flex-wrap items-center justify-between gap-2">
                        Select all{' '}
                        <span aria-live="polite" className="text-xs text-text-muted">
                          {chosen.length} selected
                        </span>
                      </span>
                    }
                    checked={chosen.length === listed.length}
                    disabled={locked}
                    onChange={(event) =>
                      setSelected(new Set(event.target.checked ? listed.map(({ uuid }) => uuid) : []))
                    }
                  />
                </li>
              )}
              {registers.map((register) => {
                const { uuid, name } = register.token;
                const reason = listed.find((row) => row.uuid === uuid)?.deletionBlockedReason;
                const description = `${rowId}-${uuid}`;
                const figure = (
                  <span id={`${description}-issued`} className="shrink-0 font-medium tabular-nums text-text-primary">
                    {register.issuedSupply === null ? (
                      <>
                        <span className="sr-only">Issued shares </span>Not recorded
                      </>
                    ) : (
                      <>
                        {formatShareCount(register.issuedSupply)}
                        <span className="sr-only"> issued shares</span>
                      </>
                    )}
                  </span>
                );
                const facts = (
                  <span id={description} className="block break-words text-xs text-text-muted">
                    {classFacts(register, canAdd)}
                    {reason && <span className="block">{reason}</span>}
                  </span>
                );
                return (
                  <li key={uuid}>
                    {selecting ? (
                      <CheckboxField
                        label={
                          <span className="py-3">
                            <span className="flex items-baseline justify-between gap-3">
                              <span className="min-w-0 break-words font-medium">{name}</span>
                              {figure}
                            </span>
                            {facts}
                          </span>
                        }
                        aria-label={`Select ${name}`}
                        aria-describedby={`${description}-issued ${description}`}
                        checked={selected.has(uuid)}
                        disabled={locked}
                        onChange={(event) => {
                          const next = new Set(selected);
                          if (event.target.checked) next.add(uuid);
                          else next.delete(uuid);
                          setSelected(next);
                        }}
                      />
                    ) : (
                      <LinkRow
                        to={`${generatePath(DESTINATIONS.companyClass.path, { uuid })}?company=${company}`}
                        label={name}
                        context="class details"
                        figure={figure}
                        disabled={locked}
                      >
                        {facts}
                      </LinkRow>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Section>
        {selecting
          ? deletableCount > 0 && (
              <Actions>
                <PageAction
                  label={`Review deletion (${deletableCount})`}
                  disabled={locked}
                  onClick={() => {
                    onNoticeClear();
                    deletion.open(selected);
                  }}
                />
              </Actions>
            )
          : canAdd && (
              <Actions>
                <PageLink
                  primary
                  disabled={locked}
                  to={`${DESTINATIONS.companyRegisterSetup.path}?company=${company}`}
                  label={DESTINATIONS.companyRegisterSetup.title}
                />
              </Actions>
            )}
      </div>
      {!operation && <Failure>{deletion.error}</Failure>}
      {operation && (
        <Modal
          isOpen={!!operation && available && visible}
          onClose={() => {
            void close();
          }}
          title={`Delete ${operation.targets.length} ${operation.targets.length === 1 ? 'share class' : 'share classes'}?`}
          showFooter
          cancelLabel={operation.finished ? 'Close' : 'Cancel'}
          cancelDisabled={operation.pending}
          confirmLabel={
            operation.pending ? (operation.retry ? 'Retry original deletion' : 'Check original deletion') : 'Delete'
          }
          confirmDisabled={!available}
          destructive
          busy={deletion.busy}
          busyLabel={operation.pending ? 'Checking…' : 'Deleting…'}
          onConfirm={
            operation.finished ? undefined : () => void (operation.pending ? deletion.recover() : deletion.execute())
          }
        >
          <div className="space-y-4">
            <p className="text-sm text-text-muted">
              {operation.targets.length === 1
                ? 'This deletes the class and all its records for everyone. This can’t be undone.'
                : 'This deletes these classes and all their records for everyone. This can’t be undone.'}
            </p>
            <ul className="space-y-2 text-sm text-text-primary">
              {operation.targets.map((target, index) => (
                <li key={target.uuid} className="break-words">
                  {target.name} · {target.symbol}
                  {index < operation.next ? ' — deleted' : ''}
                </li>
              ))}
            </ul>
            {operation.kept.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-sm font-medium text-text-primary">Will be kept</h3>
                <ul className="space-y-2 text-sm text-text-primary">
                  {operation.kept.map((target) => (
                    <li key={target.uuid} className="break-words">
                      {target.name} · {target.symbol}
                      <p className="text-xs text-text-muted">
                        {target.deletionBlockedReason ?? 'This class cannot be deleted.'}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {(operation.finished || operation.pending) && (
              <p role="status" className="text-sm text-text-muted">
                {operation.next} deleted · {operation.targets.length - operation.next} not confirmed
              </p>
            )}
            <Failure>{deletion.error}</Failure>
          </div>
        </Modal>
      )}
    </div>
  );
}
