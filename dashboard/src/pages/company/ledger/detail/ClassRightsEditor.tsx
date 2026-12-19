import { useEffect, useId, useRef } from 'react';
import { FIELD_LIMITS, isCalendarDate, rightsAttributeProblems, utcToday, type useClassRights } from '@ledova/shared';
import { ErrorSummary } from '@components/ErrorSummary';
import { Field, FileField, TextArea, TextInput } from '@components/Field';
import { Failure } from '@components/Ledger';
import { Actions, FormActions, PageAction } from '@components/Page';
import { useErrorSummary } from '@hooks/useErrorSummary';
import { useIncompleteDates } from '@hooks/useIncompleteDates';
import { useNewDocument } from '@pages/company/ledger/shared/useNewDocument';
import { StructuredRightsFields } from './StructuredRightsFields';

export function RightsEditor({
  rights,
  saveDisabled = false,
}: {
  rights: Pick<
    ReturnType<typeof useClassRights>,
    'editor' | 'setEditor' | 'busy' | 'pending' | 'stale' | 'error' | 'save' | 'close'
  >;
  saveDisabled?: boolean;
}) {
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    form.current?.querySelector('select')?.focus();
  }, []);
  const added = useNewDocument();
  const editor = rights.editor!;
  const dates = useIncompleteDates<'effectiveDate'>();
  const validation = useErrorSummary<string>({
    ...rightsAttributeProblems(editor.attributes),
    summary:
      Array.from(editor.summary).length > FIELD_LIMITS.CLASS_RIGHTS &&
      `Keep additional terms within ${FIELD_LIMITS.CLASS_RIGHTS} characters.`,
    effectiveDate:
      (dates.incomplete.effectiveDate ||
        (editor.effectiveDate && (!isCalendarDate(editor.effectiveDate) || editor.effectiveDate > utcToday()))) &&
      'Enter a complete effective date on or before today (UTC).',
  });
  const locked = rights.busy || rights.pending || rights.stale;
  return (
    <form
      ref={form}
      aria-label="Edit class rights"
      className="space-y-4"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!saveDisabled && validation.check()) void rights.save();
      }}
    >
      <ErrorSummary {...validation.summary} />
      <StructuredRightsFields
        attributes={editor.attributes}
        onChange={(attributes) => rights.setEditor({ ...editor, attributes })}
        disabled={locked}
        field={validation.field}
      />
      <Field
        label="Additional terms"
        hint="Name the relevant right when describing a condition."
        {...validation.field('summary')}
      >
        <TextArea
          value={editor.summary}
          rows={5}
          maxLength={FIELD_LIMITS.CLASS_RIGHTS * 2}
          disabled={locked}
          onChange={(event) => rights.setEditor({ ...editor, summary: event.target.value })}
        />
      </Field>
      <Field label="Effective date" hint="Leave blank if unknown." {...validation.field('effectiveDate')}>
        <TextInput
          type="date"
          max={utcToday()}
          value={editor.effectiveDate}
          disabled={locked}
          {...dates.watch('effectiveDate')}
          onChange={(event) => rights.setEditor({ ...editor, effectiveDate: event.target.value })}
        />
      </Field>
      <fieldset disabled={locked} className="space-y-3 border-t border-border-subtle pt-4">
        <legend className="sr-only">Documents</legend>
        <h3 className="text-sm font-medium text-text-primary">Documents</h3>
        {editor.documents.map((document, index) => (
          <fieldset
            key={document.id}
            ref={(row) => added.focus(row, document.id)}
            className="min-w-0 space-y-3 border-t border-border-subtle pt-3"
          >
            <legend className="sr-only">Document {index + 1}</legend>
            {document.snapshot || document.file ? (
              <p className="break-words text-sm text-text-primary">{document.snapshot?.name ?? document.file?.name}</p>
            ) : (
              <FileField
                file={document.file}
                showUploadHint
                label="File"
                onFile={(file) =>
                  rights.setEditor({
                    ...editor,
                    documents: editor.documents.map((row) => (row.id === document.id ? { ...row, file } : row)),
                  })
                }
              />
            )}
            <div className="flex justify-end">
              <PageAction
                label="Remove"
                context={`document ${index + 1}`}
                disabled={locked}
                onClick={() =>
                  rights.setEditor({ ...editor, documents: editor.documents.filter((row) => row.id !== document.id) })
                }
              />
            </div>
          </fieldset>
        ))}
        <Actions>
          <PageAction
            label="Add document"
            disabled={locked || editor.documents.length >= 100}
            onClick={() => rights.setEditor({ ...editor, documents: [...editor.documents, added.create()] })}
          />
        </Actions>
      </fieldset>
      {rights.stale && !rights.pending && (
        <Failure>
          The class rights or your administrator access changed. Close this form and reopen the current details.
        </Failure>
      )}
      <Failure id={id}>{rights.error}</Failure>
      <FormActions>
        <PageAction label="Cancel" onClick={rights.close} disabled={rights.busy || rights.pending} />
        <PageAction
          type="submit"
          label={rights.pending ? 'Retry original save' : 'Save'}
          context="Class rights"
          primary
          busy={rights.busy}
          busyLabel="Saving…"
          disabled={saveDisabled || (rights.stale && !rights.pending)}
          describedBy={rights.error ? id : undefined}
        />
      </FormActions>
    </form>
  );
}
