import { useState } from 'react';
import { usePreventRemove } from '@react-navigation/native';
import { Keyboard, Text, View, type KeyboardTypeOptions } from 'react-native';
import { randomUUID } from 'expo-crypto';
import {
  FIELD_LIMITS,
  REGISTER_ALLOTMENT_COPY as COPY,
  REGISTER_ALLOTMENT_LABELS as LABELS,
  REGISTER_ALLOTMENT_LIMITS as LIMITS,
  REGISTER_ALLOTMENT_STEPS as STEPS,
  formatDate,
  formatMoney,
  shareCount,
  useAllotmentForm,
  useErrorSummary,
  type AllotmentDocumentKind,
  type AllotmentFormOptions,
} from '@ledova/shared';
import { Action, Fact, FormActions, Rows } from '../../components/Ledger';
import { PersonSelect } from '../../components/PersonSelect';
import { Field, FileField } from '../../components/Field';
import { orderSubmissionSession } from '../../services/orderSubmissions';
import { FormNote, FormSteps, useStepFields } from './FormSteps';
import { useLedgerStyles } from './useLedgerStyles';

type Fields = ReturnType<typeof useAllotmentForm>['fields'];
type FieldKey = Exclude<keyof Fields, 'name' | 'residentialAddress'>;

const KEYBOARDS: Partial<Record<FieldKey, KeyboardTypeOptions>> = {
  shares: 'number-pad',
  consideration: 'decimal-pad',
  receivedAmount: 'decimal-pad',
};

export function AllotmentForm({
  company,
  token,
  classLabel,
  people,
  appointment,
  guard,
  newEffectGuard,
  blocked,
  onRecorded,
  onHeldChange,
  onCancel,
  visible,
  member,
  onMemberChange,
  onEdit,
}: Omit<AllotmentFormOptions, 'newKey' | 'session'> & {
  classLabel: string;
  onCancel: () => void;
  visible: boolean;
  onMemberChange: (member: string) => void;
  onEdit: () => void;
}) {
  const look = useLedgerStyles();
  const form = useAllotmentForm({
    company,
    token,
    people,
    member,
    appointment,
    guard,
    newEffectGuard,
    blocked,
    onRecorded,
    onHeldChange,
    newKey: randomUUID,
    session: orderSubmissionSession,
  });
  const checks = useErrorSummary(form.problems);
  const validation = useStepFields(checks);
  const [step, setStep] = useState<(typeof STEPS)[number]['id']>('person');
  const stepIndex = STEPS.findIndex((item) => item.id === step);
  const recipient = people.find((person) => person.member === form.member);
  const locked = form.busy || blocked || form.held;
  usePreventRemove(form.busy || form.held, () => {});
  const change = (key: keyof Fields) => (value: string) => {
    onEdit();
    form.setFields((current) => ({ ...current, [key]: value }));
  };
  const field = (key: FieldKey, label = LABELS[key], accessibilityLabel?: string) => {
    const date = key.endsWith('On');
    return (
      <Field
        label={label}
        accessibilityLabel={accessibilityLabel}
        value={form.fields[key]}
        editable={!locked}
        maxLength={LIMITS[key]}
        date={date}
        keyboardType={KEYBOARDS[key]}
        multiline={key === 'terms'}
        rows={3}
        {...validation(key)}
        onChange={change(key)}
      />
    );
  };
  const document = (kind: AllotmentDocumentKind, label = COPY.DOCUMENTS[kind], accessibilityLabel?: string) => (
    <FileField
      label={label}
      value={form.files[kind]}
      accessibilityLabel={accessibilityLabel}
      disabled={locked}
      {...validation(`${kind}Document`)}
      onFile={(file) => form.setFiles((current) => ({ ...current, [kind]: file ?? undefined }))}
    />
  );
  const submit = () => {
    if (form.busy || blocked) return;
    if (form.held) {
      Keyboard.dismiss();
      void form.submit();
      return;
    }
    if (step !== 'review') {
      if (!checks.check(STEPS[stepIndex].fields)) return;
      Keyboard.dismiss();
      setStep(STEPS[stepIndex + 1].id);
      return;
    }
    const invalid = STEPS.find((item) => item.fields.some((key) => form.problems[key]));
    if (invalid) {
      setStep(invalid.id);
      checks.check(invalid.fields);
    } else if (checks.check()) {
      Keyboard.dismiss();
      void form.submit();
    }
  };
  return (
    <View style={[look.form, !visible && look.hidden]}>
      <FormSteps label="Investor issue steps" steps={STEPS} current={step} />
      <View style={[look.fields, step !== 'person' && look.hidden]}>
        <Text accessibilityRole="header" style={look.heading}>
          Person and shares
        </Text>
        <PersonSelect
          label="Issue to"
          people={people.filter((row) => row.particularsRetained)}
          value={form.member}
          {...validation('member')}
          onChange={onMemberChange}
          allowNew
          disabled={locked}
        />
        {form.member === 'new' && (
          <>
            <Field
              label="Name"
              value={form.fields.name}
              maxLength={FIELD_LIMITS.NAME}
              editable={!locked}
              {...validation('name')}
              onChange={change('name')}
            />
            <Field
              label="Residential address"
              value={form.fields.residentialAddress}
              maxLength={FIELD_LIMITS.RESIDENTIAL_ADDRESS}
              multiline
              editable={!locked}
              {...validation('residentialAddress')}
              onChange={change('residentialAddress')}
            />
          </>
        )}
        {field('shares')}
        {field('consideration')}
      </View>
      <View style={[look.fields, step !== 'agreement' && look.hidden]}>
        <Text accessibilityRole="header" style={look.heading}>
          Agreement
        </Text>
        {field('agreementReference', 'Reference', 'Agreement reference')}
        {field('agreementOn', 'Date', 'Agreement date')}
        {field('terms', 'Terms', 'Agreement terms')}
        {document('agreement', 'Document', 'Agreement document')}
        <View style={[look.fields, look.ruled]}>
          <Text accessibilityRole="header" style={look.heading}>
            Receipt
          </Text>
          {field('receivedAmount', 'Amount received (AUD)')}
          {field('receivedOn', 'Date', 'Receipt date')}
          {document('receipt', 'Document', 'Receipt document')}
        </View>
      </View>
      <View style={[look.fields, step !== 'review' && look.hidden]}>
        <Text accessibilityRole="header" style={look.heading}>
          Issue summary
        </Text>
        <Rows>
          <Fact inline label="Issue to">
            {(form.member === 'new' ? form.fields.name : recipient?.name) ?? ''}
          </Fact>
          <Fact inline label="Share class">
            {classLabel}
          </Fact>
          <Fact inline label="Shares">
            {shareCount(form.fields.shares)}
          </Fact>
          <Fact inline label="Amount (AUD)">
            {formatMoney(form.fields.consideration, 'AUD')}
          </Fact>
          <Fact inline label="Receipt date">
            {formatDate(form.fields.receivedOn)}
          </Fact>
        </Rows>
        <View style={[look.fields, look.ruled]}>
          <Text accessibilityRole="header" style={look.heading}>
            Company authority
          </Text>
          {field('companyEventOn')}
          {field('approvingDirector')}
          {field('authorityReference')}
          {field('reason')}
          {document('authority')}
        </View>
      </View>
      <FormNote error={form.error} note={form.held ? COPY.RECOVERY_NOTE : undefined} />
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
        <Action
          label="Cancel"
          accessibilityLabel="Cancel (investor issue)"
          disabled={locked}
          onPress={() => {
            Keyboard.dismiss();
            onCancel();
          }}
        />
        <Action
          primary
          label={form.busy ? 'Preparing allotment…' : step === 'review' ? COPY.SUBMIT : 'Continue'}
          disabled={blocked}
          onPress={submit}
        />
      </FormActions>
    </View>
  );
}
