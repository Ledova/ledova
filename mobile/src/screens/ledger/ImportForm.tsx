import { useEffect, useState, type ReactNode } from 'react';
import { Keyboard, Text, View } from 'react-native';
import { usePreventRemove } from '@react-navigation/native';
import { randomUUID } from 'expo-crypto';
import {
  FIELD_LIMITS,
  REGISTER_IMPORT_COPY as COPY,
  REGISTER_SETUP_STEPS,
  openingMemberDraft,
  useImportPreparation,
  type ImportPreparationOptions,
} from '@ledova/shared';
import { Section } from '../../components/Ledger';
import { Field } from '../../components/Field';
import { useCompanyStyles } from '../../hooks/useCompanyStyles';
import { orderSubmissionSession } from '../../services/orderSubmissions';
import { ImportFooter } from './ImportFooter';
import { ImportShareholders, Problems } from './ImportShareholders';
import { ImportReview } from './ImportReview';
import { FormSteps } from './FormSteps';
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
    <ImportFooter
      look={look}
      styles={styles}
      uncertain={uncertain}
      busy={busy}
      onRecoverSaved={() => void model.prepare(true)}
      retry={!!retry}
      onRecoverConfirmation={() => {
        if (retry) run(retry.recover());
      }}
      errors={model.errors}
      visible={visible}
      editable={editable}
      phase={phase}
      emptyOpeningAllowed={emptyOpeningAllowed}
      correction={!!correction}
      memberCount={draft.members.length}
      actionsHidden={model.holderEditor || classHeld || classContentHeld}
      classActions={classActions}
      rightsActions={rightsActions}
      addAction={addAction}
      locked={locked}
      goTo={goTo}
      reviewing={reviewing}
      decisionError={model.decision.error}
      recovery={!!recovery}
      pending={pending}
      deciding={deciding}
      blocked={blocked}
      ready={model.ready}
      steps={steps}
      kind={kind}
      onLoadConfirmation={() => void model.loadPreview()}
      recorded={recorded}
      preventLeave={preventLeave}
      editing={model.editing}
      onCancel={onCancel}
      onConfirm={() => run(model.decision.confirm())}
      onFinish={() => run(model.finish())}
    />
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
        <ImportReview
          proposal={proposal}
          shareClass={shareClass}
          classReview={classReview}
          steps={steps}
          kind={kind}
          canPrepare={canPrepare}
          editing={model.editing}
          preview={model.preview}
        />
      )}
      {(!editable || phase !== 'shareholders') && footer()}
    </Section>
  );
}
