import { useEffect, useState, type ReactNode } from 'react';
import { Keyboard, Text, View } from 'react-native';
import { usePreventRemove } from '@react-navigation/native';
import { randomUUID } from 'expo-crypto';
import {
  FIELD_LIMITS,
  REGISTER_IMPORT_COPY as COPY,
  REGISTER_IMPORT_DECISIONS,
  REGISTER_SETUP_STEPS,
  openingMemberDraft,
  formatDate,
  formatShareCount,
  formatShortDate,
  hasSupportingRecords,
  importSourceRecord,
  refusalSentences,
  registerImportTotals,
  shareCount,
  useImportPreparation,
  type ImportPreparationOptions,
} from '@ledova/shared';
import { Action, Actions, Fact, FormActions, Rows, Section, ShowMore, Status } from '../../components/Ledger';
import { Field } from '../../components/Field';
import { useCompanyStyles } from '../../hooks/useCompanyStyles';
import { orderSubmissionSession } from '../../services/orderSubmissions';
import { ImportShareholders, Problems } from './ImportShareholders';
import { MemberRecords, MemberRow } from './ImportRecord';
import { FormSteps } from './IssueForms';
import { useLedgerStyles } from './useLedgerStyles';

type ImportFormProps = Omit<ImportPreparationOptions, 'newKey' | 'session' | 'initialShareholder'> & {
  fromShareholders?: boolean;
  openingMember?: string;
  shareClass: { name: string; symbol: string; type?: string };
  classFields: ReactNode | ((recordFields: ReactNode) => ReactNode);
  classActions?: ReactNode;
  classHeld?: boolean;
  classContent: ReactNode;
  rightsActions?: ReactNode;
  classReview: ReactNode;
  classContentHeld?: boolean;
  onCancelInitial?: () => boolean;
  onCancel: () => void;
};

export function ImportForm({
  shareClass,
  fromShareholders,
  openingMember,
  classFields,
  classActions,
  classHeld = false,
  classContent,
  rightsActions,
  classReview,
  classContentHeld = false,
  onCancelInitial,
  onCancel,
  ...options
}: ImportFormProps) {
  const look = useLedgerStyles();
  const styles = useCompanyStyles();
  const { steps, blocked, correction, emptyOpeningAllowed = false, visible = true } = options;
  const [initialShareholder] = useState(() => {
    if (!fromShareholders || (!options.register && !openingMember) || options.saved) return;
    return openingMemberDraft(options.companyMembers, openingMember, randomUUID);
  });
  const [onExit, setOnExit] = useState<() => void>();
  const model = useImportPreparation({
    ...options,
    initialShareholder,
    onFinished: () => setOnExit(() => options.onFinished),
    newKey: randomUUID,
    session: orderSubmissionSession,
  });
  const [running, setRunning] = useState(false);
  const run = (work: Promise<unknown>) => {
    setRunning(true);
    void work.finally(() => setRunning(false));
  };
  const { draft, proposal, phase, mutable, canPrepare, busy, uncertain, recovery, deciding, autoApply, kind } = model;
  const locked = busy || uncertain || blocked;
  const pending = running || autoApply || !!onExit;
  const retry = !deciding && !pending && recovery;
  const preventLeave = busy || deciding || (visible && (uncertain || !!recovery));
  usePreventRemove(preventLeave, () => {});
  useEffect(() => {
    if (!preventLeave) onExit?.();
  }, [onExit, preventLeave]);
  const editable = visible && mutable && canPrepare;
  const reviewing = visible && !mutable && proposal?.status === 'submitted';
  const recorded = visible && !mutable && proposal?.status === 'applied';
  const goTo = (step: typeof phase) => {
    Keyboard.dismiss();
    model.goTo(step);
  };
  const total = proposal ? formatShareCount(registerImportTotals(proposal.members).total) : '';
  const source = proposal ? importSourceRecord(proposal) : null;
  const withShareholders = !!initialShareholder && phase === 'shareholders';
  const enteringPerson = withShareholders && model.holderEditor;
  const recordFields = (
    <View style={[look.fields, (!editable || classHeld) && look.hidden]}>
      <Field
        label="Record date"
        value={draft.asAt}
        date
        hint={model.recordDateHint}
        editable={!locked}
        onChange={(asAt) => model.update((current) => ({ ...current, asAt }))}
      />
      {!!correction && !enteringPerson && (
        <>
          <Field
            label="Reason for correction"
            value={draft.reason}
            multiline
            rows={2}
            maxLength={FIELD_LIMITS.REASON}
            editable={!locked}
            onChange={(reason) => model.update((current) => ({ ...current, reason }))}
          />
          <Text style={look.muted}>This corrects the opening records. The earlier version stays in history.</Text>
        </>
      )}
    </View>
  );
  const footer = (addAction?: ReactNode) => (
    <>
      {uncertain && (
        <View style={look.list}>
          <Text style={look.muted}>
            The save result is uncertain. Keep the original details and recover the same request.
          </Text>
          <Actions>
            <Action label="Recover saved records" disabled={busy} onPress={() => void model.prepare(true)} />
          </Actions>
        </View>
      )}
      {retry && (
        <View style={look.list}>
          <Text style={look.muted}>
            The confirmation result is uncertain. Recover the original request before continuing.
          </Text>
          <Actions>
            <Action label="Recover confirmation" onPress={() => run(retry.recover())} />
          </Actions>
        </View>
      )}
      {model.errors.map((message, index) => (
        <Text key={index} accessibilityRole="alert" style={styles.error}>
          {message}
        </Text>
      ))}
      {!visible && (
        <Text style={look.muted}>
          Refresh current company access before showing these records or starting another action.
        </Text>
      )}
      {editable && phase === 'shareholders' && emptyOpeningAllowed && !correction && draft.members.length === 0 && (
        <Text style={look.muted}>
          If no shares have been issued, continue with no shareholders. Confirming records an empty opening; the first
          share issue is a separate company decision.
        </Text>
      )}
      <View style={(model.holderEditor || classHeld || classContentHeld) && look.hidden}>
        <FormActions>
          {editable && !uncertain && phase === 'details' && classActions}
          {editable && !uncertain && (phase === 'shareholders' || phase === 'rights') && (
            <Action
              label="Back"
              accessibilityLabel={phase === 'shareholders' ? 'Back (class rights)' : 'Back (share class)'}
              disabled={locked}
              onPress={() => goTo(phase === 'shareholders' ? 'rights' : 'details')}
            />
          )}
          {editable && !uncertain && phase === 'rights' && rightsActions}
          {addAction}
          {reviewing && !!model.decision.error && !recovery && !pending && (
            <Action
              label="Load confirmation"
              disabled={busy || deciding || blocked || !steps[kind]}
              onPress={() => void model.loadPreview()}
            />
          )}
          {!recorded && !(editable && !uncertain && (phase === 'shareholders' || phase === 'rights')) && (
            <Action
              label="Cancel"
              accessibilityLabel="Cancel (ledger setup)"
              disabled={preventLeave || pending || model.editing}
              onPress={() => {
                Keyboard.dismiss();
                onCancel();
              }}
            />
          )}
          {editable && !uncertain && (
            <Action
              primary
              label={phase === 'shareholders' && busy ? 'Saving draft…' : 'Continue'}
              disabled={locked}
              onPress={() => goTo(phase === 'details' ? 'rights' : phase === 'rights' ? 'shareholders' : 'review')}
            />
          )}
          {reviewing && !retry && (
            <Action
              primary
              label={pending ? 'Confirming…' : kind === 'approve' && !steps.apply ? 'Record review' : 'Confirm'}
              disabled={!model.ready || deciding || pending}
              onPress={() => run(model.decision.confirm())}
            />
          )}
          {recorded && (
            <Action
              primary
              label={pending ? 'Opening…' : 'View ownership'}
              accessibilityLabel={pending ? 'Opening… (company ownership)' : 'View ownership (company)'}
              disabled={pending}
              onPress={() => run(model.finish())}
            />
          )}
        </FormActions>
      </View>
    </>
  );
  return (
    <Section title={enteringPerson ? 'Opening holdings' : COPY.SETUP_TITLE}>
      {!enteringPerson && (!visible || proposal?.status !== 'applied') && (
        <FormSteps
          label="Ledger setup steps"
          steps={REGISTER_SETUP_STEPS}
          current={phase}
          reachable={(step) => !pending && !classContentHeld && model.stepReachable(step as typeof phase)}
          onSelect={(step) => goTo(step as typeof phase)}
        />
      )}
      <View style={[look.fields, (!visible || phase !== 'details') && look.hidden]}>
        {typeof classFields === 'function' ? (
          classFields(withShareholders ? null : recordFields)
        ) : (
          <>
            {classFields}
            {recordFields}
          </>
        )}
      </View>
      <View style={[look.fields, (!editable || classHeld || classContentHeld || phase === 'rights') && look.hidden]}>
        <Problems problems={model.attempted ? (phase === 'details' ? model.detailProblems : model.problems) : []} />
        <View style={[look.fields, phase !== 'shareholders' && look.hidden]}>
          {withShareholders && recordFields}
          {phase === 'shareholders' && (
            <ImportShareholders
              initialShareholder={initialShareholder}
              onCancelInitial={onCancelInitial}
              draft={draft}
              locked={locked}
              differs={model.differs}
              update={model.update}
              setMember={model.setMember}
              companyMembers={model.knownMembers}
              preserveParticulars={model.preserveParticulars}
              validateMember={model.holderProblems}
              onEditorChange={model.setHolderEditor}
              footer={editable ? footer : undefined}
            />
          )}
        </View>
      </View>
      <View style={[look.fields, (!visible || !mutable || phase !== 'rights' || classHeld) && look.hidden]}>
        {classContent}
      </View>
      {visible && mutable && !canPrepare && <Text style={look.muted}>{COPY.READ_ONLY_NOTE}</Text>}
      {visible && !mutable && proposal && (
        <View
          accessibilityLabel={proposal.status === 'applied' ? 'Recorded ledger' : 'Review ledger'}
          style={look.fields}
        >
          {proposal.status === 'applied' && <Status tone="done">Recorded</Status>}
          <Rows>
            <Fact label="Class name" inline>
              {shareClass.name}
            </Fact>
            <Fact label="Class code" inline>
              {shareClass.symbol}
            </Fact>
            <Fact label="Class type" inline>
              {shareClass.type || 'Not recorded'}
            </Fact>
            <Fact label="Record date" inline>
              {formatShortDate(proposal.asAt)}
            </Fact>
            <Fact label="Shares held" inline>
              {total}
            </Fact>
            <Fact label="Shareholders" inline>
              {String(proposal.members.length)}
            </Fact>
          </Rows>
          {!!proposal.correctionOf && <Text style={look.muted}>Correction: {proposal.reason}</Text>}
          {classReview}
          {hasSupportingRecords(proposal) && (
            <ShowMore show="Show supporting records" hide="Hide supporting records">
              <Rows>
                {!!source && (
                  <Fact label="Source record" inline>
                    {source}
                  </Fact>
                )}
                {proposal.asicIssuedTotal !== null && (
                  <Fact label="ASIC issued shares cross-check" inline>
                    {formatShareCount(proposal.asicIssuedTotal)}
                  </Fact>
                )}
                {proposal.asicMemberCount !== null && (
                  <Fact label="Shareholders listed by ASIC" inline>
                    {String(proposal.asicMemberCount)}
                  </Fact>
                )}
                {!!proposal.registerEvidence && (
                  <Fact label="Source copy" inline>
                    Retained company-provided register copy
                  </Fact>
                )}
                {!!proposal.asicEvidence && (
                  <Fact label="ASIC copy" inline>
                    Retained company-provided extract
                  </Fact>
                )}
              </Rows>
            </ShowMore>
          )}
          <MemberRecords members={proposal.members} />
          {proposal.formerMembers.length > 0 && (
            <Rows>
              {proposal.formerMembers.map((member, index) => (
                <View key={index} style={look.row}>
                  <MemberRow
                    name={member.name}
                    shares={shareCount(member.shares)}
                    address={member.residentialAddress}
                    facts={`Former shareholder · Ceased ${formatShortDate(member.ceasedOn)}`}
                  />
                </View>
              ))}
            </Rows>
          )}
          {proposal.status === 'submitted' && canPrepare && !!steps.reject && (
            <Text style={look.small}>{COPY.EDIT_NOTE}</Text>
          )}
          {model.editing && (
            <Text accessibilityLiveRegion="polite" style={look.muted}>
              {COPY.REOPENING}
            </Text>
          )}
          {proposal.status === 'submitted' && !steps[kind] && (
            <Text style={look.muted}>
              {kind === 'apply'
                ? 'These records are reviewed. A company appointee with confirmation access must confirm the mirror before ownership is recorded.'
                : 'These records are saved. A company appointee with review access must review them before confirmation.'}
            </Text>
          )}
          {proposal.status === 'submitted' && !!proposal.correctionOf && !!model.preview && (
            <View accessibilityLabel="Correction compared with the current mirror" style={look.fields}>
              <Text style={look.muted}>Correction compared with the current mirror</Text>
              <Rows>
                {model.preview.comparison.map((row) => (
                  <View key={row.member} style={look.summary}>
                    <Text style={look.title}>{row.name ?? 'Earlier shareholder'}</Text>
                    <Fact label="Before">
                      {`${row.stored === null ? 'Not held' : formatShareCount(row.stored)} · ${formatDate(row.enteredOn, 'Not recorded')}`}
                    </Fact>
                    <Fact label="After">
                      {`${row.imported === null ? 'Not held' : formatShareCount(row.imported)} · ${formatDate(row.importedEnteredOn, 'Not recorded')}`}
                    </Fact>
                  </View>
                ))}
              </Rows>
            </View>
          )}
          {proposal.status === 'submitted' && !!model.preview?.unmetRequirements.length && (
            <View accessibilityRole="alert" style={look.terms}>
              {refusalSentences(model.preview.unmetRequirements, REGISTER_IMPORT_DECISIONS.unmet).map((sentence) => (
                <Text key={sentence} style={styles.error}>
                  {sentence}
                </Text>
              ))}
            </View>
          )}
        </View>
      )}
      {(!editable || phase !== 'shareholders') && footer()}
    </Section>
  );
}
