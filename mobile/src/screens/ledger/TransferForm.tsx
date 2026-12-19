import { useState } from 'react';
import { Keyboard, Text, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import {
  FIELD_LIMITS,
  REGISTER_TRANSFER_COPY as COPY,
  formatDate,
  shareCount,
  useErrorSummary,
  useTransferPreparation,
  REGISTER_TRANSFER_STEPS as STEPS,
  transferHolding,
  type TransferDocumentKind,
  type TransferPreparationOptions,
  useHeldChange,
} from '@ledova/shared';
import { Action, Fact, FormActions, Rows } from '../../components/Ledger';
import { PersonSelect } from '../../components/PersonSelect';
import { Field, FileField } from '../../components/Field';
import { orderSubmissionSession } from '../../services/orderSubmissions';
import { FormNote, FormSteps, useStepFields } from './FormSteps';
import { LeaveWarning } from '../../components/LeaveWarning';
import { useLedgerStyles } from './useLedgerStyles';

type Draft = ReturnType<typeof useTransferPreparation>['draft'];
type FieldKey = Exclude<keyof Draft, 'fromMember' | 'toMember' | 'name' | 'residentialAddress'>;

const LIMITS: Partial<Record<FieldKey, number>> = {
  shares: FIELD_LIMITS.REGISTER_SHARES,
  terms: FIELD_LIMITS.TERMS,
  approvingDirector: FIELD_LIMITS.DIRECTOR,
  authorityReference: FIELD_LIMITS.REFERENCE,
  reason: FIELD_LIMITS.REASON,
};

export function TransferForm({
  classLabel,
  onCancel,
  onHeldChange,
  prepared,
  ...options
}: Omit<TransferPreparationOptions, 'newKey' | 'session'> & {
  classLabel: string;
  prepared: boolean;
  onCancel: () => void;
  onHeldChange: (held: boolean) => void;
}) {
  const look = useLedgerStyles();
  const { blocked } = options;
  const model = useTransferPreparation({ ...options, newKey: randomUUID, session: orderSubmissionSession });
  const checks = useErrorSummary(model.problems);
  const validation = useStepFields(checks);
  const [step, setStep] = useState<(typeof STEPS)[number]['id']>('people');
  const stepIndex = STEPS.findIndex((item) => item.id === step);
  const locked = model.held || blocked || prepared;
  useHeldChange(model.held, onHeldChange);
  const field = (key: FieldKey, label: string, accessibilityLabel?: string) => {
    const date = key.endsWith('On');
    return (
      <Field
        label={label}
        accessibilityLabel={accessibilityLabel}
        hint={key === 'shares' ? model.holdingHint : undefined}
        value={model.draft[key]}
        editable={!locked}
        maxLength={LIMITS[key]}
        date={date}
        keyboardType={key === 'shares' ? 'number-pad' : undefined}
        multiline={key === 'terms'}
        rows={3}
        {...validation(key)}
        onChange={(value) => model.change(key, key === 'shares' ? value.trim() : value)}
      />
    );
  };
  const document = (kind: TransferDocumentKind, label: string) => (
    <FileField
      label={label}
      value={model.files[kind]}
      disabled={locked}
      {...validation(`${kind}Document`)}
      onFile={(file) => model.changeFile(kind, file)}
    />
  );
  const submit = () => {
    if (model.busy || blocked || prepared) return;
    if (model.retry) {
      Keyboard.dismiss();
      void model.submit();
      return;
    }
    if (step !== 'review') {
      if (!checks.check(STEPS[stepIndex].fields)) return;
      Keyboard.dismiss();
      setStep(STEPS[stepIndex + 1].id);
      return;
    }
    const invalid = STEPS.find((item) => item.fields.some((key) => model.problems[key]));
    if (invalid) {
      setStep(invalid.id);
      checks.check(invalid.fields);
    } else if (checks.check()) {
      Keyboard.dismiss();
      void model.submit();
    }
  };
  return (
    <View style={look.form}>
      {model.edited && !prepared && <LeaveWarning held={model.held} />}
      <FormSteps label="Transfer steps" steps={STEPS} current={step} />
      <View style={[look.fields, step !== 'people' && look.hidden]}>
        <PersonSelect
          label={COPY.FROM}
          people={model.transferors}
          value={model.draft.fromMember}
          onChange={(value) => model.change('fromMember', value)}
          context={transferHolding}
          disabled={locked}
          {...validation('fromMember')}
        />
        <PersonSelect
          label={COPY.TO}
          people={model.recipients}
          value={model.draft.toMember}
          onChange={(value) => model.change('toMember', value)}
          context={transferHolding}
          disabled={locked}
          {...validation('toMember')}
        />
        {model.fresh && (
          <>
            <Field
              label="Name"
              value={model.draft.name}
              maxLength={FIELD_LIMITS.NAME}
              editable={!locked}
              {...validation('name')}
              onChange={(value) => model.change('name', value)}
            />
            <Field
              label="Residential address"
              value={model.draft.residentialAddress}
              maxLength={FIELD_LIMITS.RESIDENTIAL_ADDRESS}
              multiline
              editable={!locked}
              {...validation('residentialAddress')}
              onChange={(value) => model.change('residentialAddress', value)}
            />
          </>
        )}
        {!!model.recipient?.lastCeasedOn && (
          <Text style={look.muted}>
            Last ceased in this class: {formatDate(model.recipient.lastCeasedOn)}. The same member ID is retained on
            return.
          </Text>
        )}
        {model.fresh && (
          <Text style={look.muted}>
            This member’s particulars passed the retention period. Supply their current particulars from the signed
            instrument, keeping their existing member ID.
          </Text>
        )}
        {field('shares', COPY.SHARES)}
        {field('companyEventOn', COPY.COMPANY_EVENT_ON)}
      </View>
      <View style={[look.fields, step !== 'documents' && look.hidden]}>
        {field('signedOn', 'Signed on')}
        {field('lodgedOn', 'Lodged with company on')}
        {field('terms', 'Terms', 'Transfer terms')}
        {document('instrument', 'Signed transfer instrument')}
      </View>
      <View style={[look.fields, step !== 'review' && look.hidden]}>
        <Text accessibilityRole="header" style={look.heading}>
          Transfer summary
        </Text>
        <Rows>
          <Fact label={COPY.FROM}>{model.from?.name ?? ''}</Fact>
          <Fact label={COPY.TO}>{(model.fresh ? model.draft.name : model.recipient?.name) ?? ''}</Fact>
          <Fact label="Share class">{classLabel}</Fact>
          <Fact label="Shares">{shareCount(model.draft.shares)}</Fact>
          <Fact label="Transfer date">{formatDate(model.draft.companyEventOn)}</Fact>
          <Fact label="Signed transfer instrument">{model.files.instrument?.name ?? ''}</Fact>
        </Rows>
        <View style={[look.fields, look.ruled]}>
          <Text accessibilityRole="header" style={look.heading}>
            Company authority
          </Text>
          {field('approvingDirector', COPY.DIRECTOR)}
          {field('authorityReference', 'Authority reference')}
          {field('reason', 'Reason')}
          {document('authority', 'Authority document')}
        </View>
      </View>
      <FormNote error={model.error} />
      <FormActions>
        {stepIndex > 0 && (
          <Action
            label="Back"
            disabled={locked}
            onPress={() => {
              checks.reset();
              Keyboard.dismiss();
              setStep(STEPS[stepIndex - 1].id);
            }}
          />
        )}
        <Action label="Cancel" accessibilityLabel="Cancel (non-paid transfer)" disabled={locked} onPress={onCancel} />
        <Action
          primary
          label={model.busy ? 'Preparing transfer…' : step === 'review' ? COPY.SUBMIT : 'Continue'}
          disabled={blocked || prepared}
          onPress={submit}
        />
      </FormActions>
    </View>
  );
}
