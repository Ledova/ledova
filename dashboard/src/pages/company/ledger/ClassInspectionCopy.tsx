import { useEffect, useRef, useState } from 'react';
import { Field, TextInput } from '@components/Field';
import {
  FIELD_LIMITS,
  hasCurrentRegisterReadAuthority,
  inspectionCopiesKey,
  useClassInspectionCopy,
  useOwnAppointments,
  type OrderSubmissionOwner,
  type TokenHoldersResponse,
  formatDate,
} from '@ledova/shared';
import { type QueryKey, useQueryClient } from '@tanstack/react-query';
import { LoadError, Outcome, Row, Rows, Section, Failure } from '@components/Ledger';
import { Actions, FormActions, PageAction } from '@components/Page';
import { ErrorSummary } from '@components/ErrorSummary';
import { useErrorSummary } from '@hooks/useErrorSummary';
import { BROWSER_FILES } from '@utils/saveFile';
import { InspectionCopyHistory } from './OutputHistory';

export function ClassInspectionCopy({
  owner,
  company,
  register,
  registerQueryKey,
  guard,
  sourceReady,
  onEditingChange,
}: {
  owner: OrderSubmissionOwner;
  company: string;
  register: TokenHoldersResponse;
  registerQueryKey: QueryKey;
  guard: () => void;
  sourceReady: boolean;
  onEditingChange?: (key: string, open: boolean) => void;
}) {
  const client = useQueryClient();
  const appointments = useOwnAppointments(owner, guard);
  const authorised = appointments.isSuccess && hasCurrentRegisterReadAuthority(appointments.data, company);
  if (appointments.isError)
    return (
      <LoadError retry={() => appointments.refetch()} busy={appointments.isFetching}>
        Your appointments could not be loaded.
      </LoadError>
    );
  if (appointments.isSuccess && appointments.fetchStatus === 'idle' && !authorised)
    return (
      <p className="text-sm text-text-muted">
        A current company register appointment is required to prepare inspection copies.
      </p>
    );
  const ready = sourceReady && authorised && appointments.fetchStatus === 'idle';
  return (
    <div className="space-y-6">
      <Section title="Prepared copies">
        <InspectionCopyHistory owner={owner} token={register.token.uuid} guard={guard} enabled={ready} />
      </Section>
      <InspectionRequest
        key={`${company}/${register.token.uuid}`}
        registerQueryKey={registerQueryKey}
        register={register}
        guard={guard}
        sourceReady={ready}
        onEditingChange={onEditingChange}
        onPrepared={() => void client.invalidateQueries({ queryKey: inspectionCopiesKey(owner, register.token.uuid) })}
      />
    </div>
  );
}

type InspectionSource = {
  register: TokenHoldersResponse;
  registerQueryKey: QueryKey;
  guard: () => void;
  sourceReady: boolean;
  onPrepared: () => void;
};

function InspectionRequest({
  onEditingChange,
  ...source
}: InspectionSource & { onEditingChange?: (key: string, open: boolean) => void }) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const editingKey = `inspection/${source.register.token.uuid}`;
  useEffect(() => {
    onEditingChange?.(editingKey, open);
    return () => onEditingChange?.(editingKey, false);
  }, [editingKey, onEditingChange, open]);
  return open ? (
    <InspectionForm
      {...source}
      close={() => {
        setOpen(false);
        requestAnimationFrame(() => opener.current?.focus());
      }}
    />
  ) : (
    <Actions>
      <PageAction
        ref={opener}
        primary
        label="Prepare"
        context="inspection copy"
        disabled={!source.sourceReady || !source.register.initialized}
        onClick={() => setOpen(true)}
      />
    </Actions>
  );
}

function InspectionForm({ onPrepared, close, ...source }: InspectionSource & { close: () => void }) {
  const firstField = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const { today, draft, setDraft, target, setTarget, busy, error, downloaded, problems, blocked, preview, download } =
    useClassInspectionCopy({ ...source, onDownloaded: onPrepared, files: BROWSER_FILES });
  const checks = useErrorSummary(problems);
  useEffect(() => {
    (target ? heading.current : firstField.current)?.focus();
  }, [target]);
  return (
    <Section title="New inspection copy" headingRef={heading}>
      <form
        aria-label="New inspection copy"
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!target && checks.check()) void preview();
        }}
      >
        <p className="text-sm text-text-muted">
          Prepare an inspection CSV under your current company appointment. It includes residential addresses. The
          company&apos;s request and output provenance are retained.
        </p>
        <ErrorSummary {...checks.summary} />
        {target ? (
          <Rows>
            <Row label="Share class">{source.register.token.name}</Row>
            <Row label="Instruction">{target.request.instruction}</Row>
            <Row label="Recipient">{target.request.recipient}</Row>
            <Row label="Request date">{formatDate(target.request.requestedOn)}</Row>
          </Rows>
        ) : (
          <fieldset disabled={blocked} className="grid gap-4 sm:grid-cols-2">
            <Field {...checks.field('instruction')} label="Written instruction reference">
              <TextInput
                ref={firstField}
                maxLength={FIELD_LIMITS.REFERENCE}
                value={draft.instruction}
                onChange={(event) => setDraft({ ...draft, instruction: event.target.value })}
              />
            </Field>
            <Field {...checks.field('recipient')} label="Recipient">
              <TextInput
                maxLength={FIELD_LIMITS.NAME}
                value={draft.recipient}
                onChange={(event) => setDraft({ ...draft, recipient: event.target.value })}
              />
            </Field>
            <Field {...checks.field('requestedOn')} label="Date of request (Sydney)">
              <TextInput
                type="date"
                max={today}
                value={draft.requestedOn}
                onChange={(event) => setDraft({ ...draft, requestedOn: event.target.value })}
              />
            </Field>
          </fieldset>
        )}
        <Failure>{error}</Failure>
        <Outcome>{downloaded && 'The inspection copy was downloaded.'}</Outcome>
        <FormActions>
          <PageAction label="Cancel" context="inspection copy" disabled={!!busy} onClick={close} />
          {target && <PageAction label="Edit" context="request" disabled={blocked} onClick={() => setTarget(null)} />}
          {target ? (
            <PageAction
              key="download"
              primary
              label="Download"
              context="inspection copy"
              busy={busy === 'download'}
              busyLabel="Downloading…"
              disabled={blocked}
              onClick={() => void download()}
            />
          ) : (
            <PageAction
              key="preview"
              type="submit"
              primary
              label="Preview"
              context="inspection copy"
              busy={busy === 'preview'}
              busyLabel="Preparing preview…"
              disabled={blocked}
            />
          )}
        </FormActions>
      </form>
    </Section>
  );
}
