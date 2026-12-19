import { useId } from 'react';
import { Field, TextInput, FileField } from '@components/Field';
import { ErrorSummary } from '@components/ErrorSummary';
import { useErrorSummary } from '@hooks/useErrorSummary';
import { useIncompleteDates } from '@hooks/useIncompleteDates';
import { FormActions, PageAction } from '@components/Page';
import { type AuthorityRequestFormProps, failureSentence, useAuthorityRequestForm, utcToday } from '@ledova/shared';
import { Failure } from '@components/Ledger';
import { AuthorityCapabilityFields } from '@pages/company/shared/AuthorityCapabilityFields';

export function AuthorityRequestForm({ company, disabled, guard, onSuccess, onCancel }: AuthorityRequestFormProps) {
  const dates = useIncompleteDates<'expiry'>();
  const {
    file,
    setFile,
    requested,
    setRequested,
    delegatable,
    setDelegatable,
    expiry,
    setExpiry,
    submission,
    change,
    busy,
    problems,
    toggle,
    send,
  } = useAuthorityRequestForm({
    company,
    disabled,
    guard,
    onSuccess,
    incomplete: dates.incomplete,
  });
  const checks = useErrorSummary(problems);
  const actions = checks.field('actions');
  const actionsError = useId();
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (checks.check()) void send();
      }}
    >
      <ErrorSummary {...checks.summary} />
      <p className="text-sm text-text-muted">
        Company information is provided by the company. Submit a private request for your own representative role at{' '}
        {company.name}, then accept the authorisation declaration to establish your appointment. Submitting evidence
        alone grants no authority.
      </p>
      <p className="text-sm text-text-muted">
        Initial admission requires Manage company information and team in your own requested actions. Your evidence and
        request history remain private to your account; no ASIC extract is required.
      </p>
      <AuthorityCapabilityFields
        actions={actions}
        errorId={actionsError}
        disabled={disabled || busy}
        legends={{
          requested: 'Actions you request for yourself',
          delegatable: 'Actions you request permission to delegate',
        }}
        scopes={[
          { scope: 'requested', values: requested, set: setRequested },
          { scope: 'delegatable', values: delegatable, set: setDelegatable },
        ]}
        change={change}
        toggle={toggle}
      />
      <Field {...checks.field('expiry')} label="Expiry date (UTC)">
        <TextInput
          type="date"
          min={utcToday()}
          value={expiry}
          {...dates.watch('expiry')}
          disabled={disabled || busy}
          onChange={(event) => change(() => setExpiry(event.target.value))}
        />
      </Field>
      <FileField
        file={file}
        label="Supporting document"
        disabled={disabled || busy}
        onFile={(file) => change(() => setFile(file))}
      />
      {submission.isError && (
        <Failure>
          {failureSentence(submission.error, 'The request could not be recorded. Retry with the same details.')}
        </Failure>
      )}
      <FormActions>
        <PageAction label="Cancel" disabled={disabled || busy} onClick={onCancel} />
        <PageAction
          type="submit"
          label="Submit"
          context="authority request"
          busy={busy}
          busyLabel="Submitting…"
          primary
          disabled={disabled}
        />
      </FormActions>
    </form>
  );
}
