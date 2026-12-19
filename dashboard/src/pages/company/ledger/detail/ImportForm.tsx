import { useRunningAction } from '@hooks/useRunningAction';
import { COMPANY_DASHBOARD_PATH } from '@utils/paths';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  FIELD_LIMITS,
  REGISTER_IMPORT_COPY,
  REGISTER_IMPORT_DECISIONS,
  REGISTER_SETUP_STEPS,
  openingMemberDraft,
  formatShortDate,
  hasSupportingRecords,
  importSourceRecord,
  registerImportTotals,
  refusalSentences,
  shareCount,
  useImportPreparation,
  type ImportPreparationOptions,
} from '@ledova/shared';
import { Section, Status, Failure } from '@components/Ledger';
import { Actions, FormActions, PageAction } from '@components/Page';
import { FormSteps } from '@components/FormSteps';
import { ErrorSummary } from '@components/ErrorSummary';
import { Field, TextArea, TextInput } from '@components/Field';
import { useId, useRef, useState, type ReactNode } from 'react';

import { BringRecords } from './BringRecords';
import { ImportCorrectionComparison } from './ImportCorrectionComparison';
import { ImportSummaryRows } from './ImportSummaryRows';
import { ImportSupportingRecords } from './ImportSupportingRecords';
import { useShareholderReturn } from '@pages/company/ledger/shared/shareholders';
import { registerPlace } from '@pages/company/ledger/shared/registerPlace';
import { MemberRecords, MemberRow } from '@pages/company/ledger/shared/MemberRecords';

type ImportFormProps = Omit<ImportPreparationOptions, 'onFinished' | 'newKey' | 'session' | 'initialShareholder'> & {
  shareClass?: { name: string; symbol: string; type?: string };
  classFields?: ReactNode;
  classDetails?: (recordFields: ReactNode) => ReactNode;
  classActions?: ReactNode;
  classContent: ReactNode;
  rightsActions?: ReactNode;
  classReview: ReactNode;
  classContentHeld?: boolean;
  classHeld?: boolean;
};

export function ImportForm({
  owner,
  guard,
  newEffectGuard = guard,
  company,
  shareClass,
  register,
  appointment,
  steps,
  blocked,
  onConflict,
  correction,
  saved,
  classFields,
  classDetails,
  classActions,
  classContent,
  rightsActions,
  classReview,
  classContentHeld = false,
  classHeld = false,
  classProblems = [],
  resolveRegister,
  companyMembers,
  emptyOpeningAllowed = false,
  visible = true,
  onHeldChange,
}: ImportFormProps) {
  const { running, track } = useRunningAction();
  const navigate = useNavigate();
  const { state } = useLocation();
  const fromShareholders = state?.fromShareholders === company;
  const returnToShareholder = useShareholderReturn(fromShareholders ? company : undefined, state?.openingMember);
  const [initialShareholder] = useState(() => {
    if (!fromShareholders || (!register && !state?.openingMember) || saved) return;
    return openingMemberDraft(
      companyMembers,
      typeof state?.openingMember === 'string' ? state.openingMember : undefined,
    );
  });
  const [returning, setReturning] = useState<'recover' | 'finish'>();
  const preparationFormId = useId();
  const [tries, setTries] = useState(0);
  const focusedTry = useRef(0);
  const {
    today,
    recordDateHint,
    knownMembers,
    preserveParticulars,
    draft,
    proposal,
    phase,
    setPhase,
    goTo,
    stepReachable,
    holderEditor,
    setHolderEditor,
    busy,
    uncertain,
    attempted,
    setAttempted,
    autoApply,
    editing,
    canPrepare,
    finish,
    deciding,
    recovery,
    mutable,
    update,
    setMember,
    problems,
    detailProblems,
    holderProblems,
    differs,
    prepare,
    decision,
    kind,
    currentTarget,
    ready,
    loadPreview,
    preview,
    errors,
  } = useImportPreparation({
    owner,
    guard,
    newEffectGuard,
    company,
    register,
    appointment,
    steps,
    blocked,
    onConflict,
    correction,
    saved,
    initialShareholder,
    classProblems,
    resolveRegister,
    companyMembers,
    emptyOpeningAllowed,
    visible,
    onHeldChange,
    newKey: () => crypto.randomUUID(),
    onFinished: () => {
      setReturning(recovery ? 'recover' : 'finish');
      void navigate(`${COMPANY_DASHBOARD_PATH}?${new URLSearchParams({ company })}`);
    },
  });

  const pending = !!running || autoApply || !!returning;
  const retrying = running === 'recover' || returning === 'recover';
  const showRecovery = retrying || (!!recovery && !deciding && !pending);
  const source = proposal ? importSourceRecord(proposal) : null;
  const withShareholders = !!initialShareholder && phase === 'shareholders';
  const enteringPerson = withShareholders && holderEditor;
  const recordFields = (
    <fieldset
      hidden={!canPrepare}
      disabled={!canPrepare || busy || uncertain || blocked || classHeld || classContentHeld}
      className={withShareholders ? 'grid items-start gap-4 sm:grid-cols-2' : 'space-y-3'}
    >
      <legend className="sr-only">Record date</legend>
      <Field label="Record date" hint={recordDateHint}>
        <TextInput
          form={preparationFormId}
          type="date"
          max={today}
          value={draft.asAt}
          onChange={(event) => update((current) => ({ ...current, asAt: event.target.value }))}
        />
      </Field>
      {correction && !enteringPerson && (
        <>
          <Field label="Reason for correction">
            <TextArea
              form={preparationFormId}
              rows={2}
              value={draft.reason}
              maxLength={FIELD_LIMITS.REASON}
              onChange={(event) => update((current) => ({ ...current, reason: event.target.value }))}
            />
          </Field>
          <p className="text-sm text-text-muted sm:col-span-full">
            This corrects the opening records. The earlier version stays in history.
          </p>
        </>
      )}
    </fieldset>
  );
  const cancelAction = (
    <PageAction
      label="Cancel"
      disabled={busy || blocked || uncertain || deciding || pending || editing || !!recovery}
      onClick={() => {
        if (fromShareholders) return void navigate(-1);
        const place = registerPlace({ company, token: register?.token.uuid });
        navigate(place.to, { state: place.state });
      }}
    />
  );
  const continueAction = (
    <PageAction
      {...(phase === 'rights'
        ? {
            onClick: () => {
              setTries((count) => count + 1);
              goTo('shareholders');
            },
          }
        : { type: 'submit', form: preparationFormId })}
      label="Continue"
      primary
      busy={phase === 'shareholders' && busy}
      busyLabel="Saving draft…"
      disabled={busy || blocked || holderEditor}
    />
  );
  return (
    <Section title={enteringPerson ? 'Opening holdings' : REGISTER_IMPORT_COPY.SETUP_TITLE}>
      {!enteringPerson && (!visible || proposal?.status !== 'applied') && (
        <FormSteps
          label="Ledger setup steps"
          steps={REGISTER_SETUP_STEPS}
          current={phase}
          reachable={(step) => !pending && !classContentHeld && stepReachable(step as typeof phase)}
          onSelect={(step) => {
            const target = step as typeof phase;
            if (
              REGISTER_SETUP_STEPS.findIndex((step) => step.id === target) >
              REGISTER_SETUP_STEPS.findIndex((step) => step.id === phase)
            )
              setTries((count) => count + 1);
            goTo(target);
          }}
        />
      )}
      <div hidden={!visible || !mutable || phase !== 'details'}>
        {classDetails?.(withShareholders ? null : recordFields)}
      </div>
      <div hidden={!visible || classHeld || classContentHeld}>
        <>
          {mutable ? (
            canPrepare ? (
              <form
                id={preparationFormId}
                hidden={phase === 'rights'}
                className="space-y-5"
                noValidate
                onSubmit={(event) => {
                  event.preventDefault();
                  setTries((count) => count + 1);
                  if (phase === 'details') {
                    setAttempted(true);
                    if (!detailProblems.length && !blocked) {
                      setAttempted(false);
                      setPhase('rights');
                    }
                  } else if (!holderEditor) void prepare();
                }}
              >
                <ErrorSummary
                  attempt={tries}
                  claim={(count) => count > focusedTry.current && (focusedTry.current = count) === count}
                  problems={
                    attempted ? (phase === 'details' ? detailProblems : problems).map((message) => ({ message })) : []
                  }
                />
                {(phase !== 'details' || !classDetails) && (
                  <fieldset
                    disabled={busy || uncertain || blocked}
                    className={
                      phase === 'details' ? 'grid min-w-0 items-start gap-6 md:grid-cols-2' : 'min-w-0 space-y-5'
                    }
                  >
                    {phase === 'details' && classFields}
                    {((phase === 'details' && !classDetails) || withShareholders) && recordFields}
                    {phase === 'shareholders' && (
                      <BringRecords
                        initialShareholder={initialShareholder}
                        onCancelInitial={returnToShareholder}
                        draft={draft}
                        busy={busy}
                        differs={differs}
                        update={update}
                        setMember={setMember}
                        companyMembers={knownMembers}
                        preserveParticulars={preserveParticulars}
                        validateMember={holderProblems}
                        onEditorChange={setHolderEditor}
                        footer={(addAction) =>
                          !uncertain && (
                            <>
                              {emptyOpeningAllowed && !correction && draft.members.length === 0 && (
                                <p className="text-sm text-text-muted">
                                  If no shares have been issued, continue with no shareholders. Confirming records an
                                  empty opening; the first share issue is a separate company decision.
                                </p>
                              )}
                              <FormActions>
                                <PageAction
                                  label="Back"
                                  context="class rights"
                                  disabled={busy || blocked || holderEditor}
                                  onClick={() => {
                                    setAttempted(false);
                                    setPhase('rights');
                                  }}
                                />
                                {addAction}
                                {continueAction}
                              </FormActions>
                            </>
                          )
                        }
                      />
                    )}
                  </fieldset>
                )}
              </form>
            ) : (
              <p className="text-sm text-text-muted">{REGISTER_IMPORT_COPY.READ_ONLY_NOTE}</p>
            )
          ) : (
            visible &&
            proposal && (
              <section
                aria-label={proposal.status === 'applied' ? 'Recorded ledger' : 'Review ledger'}
                className="space-y-5"
              >
                {proposal.status === 'applied' && (
                  <p className="text-sm text-text-primary">
                    <Status tone="done">Recorded</Status>
                  </p>
                )}
                <ImportSummaryRows
                  className={shareClass?.name ?? register?.token.name ?? 'Not recorded'}
                  classCode={shareClass?.symbol ?? register?.token.symbol ?? 'Not recorded'}
                  classType={shareClass?.type}
                  asAt={proposal.asAt}
                  total={registerImportTotals(proposal.members).total}
                  shareholders={proposal.members.length}
                />
                <fieldset disabled={pending} className="min-w-0">
                  {classReview}
                </fieldset>
                {proposal.correctionOf && <p className="text-sm text-text-muted">Correction: {proposal.reason}</p>}
                {hasSupportingRecords(proposal) && (
                  <ImportSupportingRecords
                    source={source}
                    asicIssuedTotal={proposal.asicIssuedTotal}
                    asicMemberCount={proposal.asicMemberCount}
                    registerEvidence={proposal.registerEvidence}
                    asicEvidence={proposal.asicEvidence}
                  />
                )}
                <MemberRecords members={proposal.members} />
                {!!proposal.formerMembers.length && (
                  <ul aria-label="Former shareholders" className="divide-y divide-border-subtle">
                    {proposal.formerMembers.map((member, index) => (
                      <MemberRow
                        key={index}
                        name={member.name}
                        shares={shareCount(member.shares)}
                        address={member.residentialAddress}
                        facts={`Former shareholder · Ceased ${formatShortDate(member.ceasedOn)}`}
                      />
                    ))}
                  </ul>
                )}
                {proposal.status === 'submitted' && canPrepare && steps.reject && (
                  <p className="text-xs text-text-muted">{REGISTER_IMPORT_COPY.EDIT_NOTE}</p>
                )}
                {editing && (
                  <p role="status" className="text-sm text-text-muted">
                    {REGISTER_IMPORT_COPY.REOPENING}
                  </p>
                )}
                {proposal.status === 'submitted' && !steps[kind] && (
                  <p className="text-sm text-text-muted">
                    {kind === 'apply'
                      ? 'These records are reviewed. A company appointee with confirmation access must confirm the mirror before ownership is recorded.'
                      : 'These records are saved. A company appointee with review access must review them before confirmation.'}
                  </p>
                )}
                {proposal.status === 'submitted' && (
                  <>
                    {proposal.correctionOf && preview && <ImportCorrectionComparison comparison={preview.comparison} />}
                    {preview?.unmetRequirements.length ? (
                      <ul role="alert" className="space-y-1 text-sm text-error-light">
                        {refusalSentences(preview.unmetRequirements, REGISTER_IMPORT_DECISIONS.unmet).map(
                          (sentence) => (
                            <li key={sentence}>{sentence}</li>
                          ),
                        )}
                      </ul>
                    ) : null}
                    <FormActions>
                      {decision.error && !currentTarget && !showRecovery && !pending && (
                        <PageAction
                          label="Load confirmation"
                          disabled={busy || deciding || blocked || !steps[kind]}
                          onClick={() => void loadPreview()}
                        />
                      )}
                      {cancelAction}
                      {!showRecovery && (
                        <PageAction
                          label={kind === 'approve' && !steps.apply ? 'Record review' : 'Confirm'}
                          busy={pending || decision.busy}
                          busyLabel={pending ? 'Confirming…' : 'Loading confirmation…'}
                          primary
                          disabled={!ready || deciding || classContentHeld}
                          onClick={() => track('confirm', decision.confirm())}
                        />
                      )}
                    </FormActions>
                  </>
                )}
                {proposal.status === 'applied' && (
                  <FormActions>
                    <PageAction
                      label="View ownership"
                      context={pending ? 'company ownership' : 'company'}
                      primary
                      busy={pending}
                      disabled={classContentHeld}
                      busyLabel="Opening…"
                      onClick={() => track('finish', finish())}
                    />
                  </FormActions>
                )}
              </section>
            )
          )}
        </>
      </div>
      <div hidden={!visible || !mutable || phase !== 'rights' || classHeld}>{classContent}</div>
      {visible &&
        mutable &&
        canPrepare &&
        !classHeld &&
        !classContentHeld &&
        !uncertain &&
        !holderEditor &&
        (phase === 'details' || phase === 'rights') && (
          <FormActions>
            {phase === 'details' ? (
              <>
                {classActions}
                {cancelAction}
              </>
            ) : (
              <>
                <PageAction
                  label="Back"
                  context="share class"
                  disabled={busy || blocked}
                  onClick={() => goTo('details')}
                />
                {rightsActions}
              </>
            )}
            {continueAction}
          </FormActions>
        )}
      {uncertain && (
        <div className="space-y-2">
          <p className="text-sm text-text-muted">
            The save result is uncertain. Keep the original details and recover the same request.
          </p>
          <Actions>
            <PageAction label="Recover saved records" disabled={busy} onClick={() => void prepare(true)} />
          </Actions>
        </div>
      )}
      {showRecovery && (
        <div className="space-y-2">
          <p className="text-sm text-text-muted">
            The confirmation result is uncertain. Recover the original request before continuing.
          </p>
          <Actions>
            <PageAction
              label="Recover confirmation"
              disabled={retrying || !recovery || classContentHeld}
              onClick={() => recovery && track('recover', recovery.recover())}
            />
          </Actions>
        </div>
      )}
      {errors.map((message, index) => (
        <Failure key={index}>{message}</Failure>
      ))}
      {!visible && (
        <p className="text-sm text-text-muted">
          Refresh current company access before showing these records or starting another action.
        </p>
      )}
    </Section>
  );
}
