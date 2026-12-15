import { useContext, useLayoutEffect, useRef, useState } from 'react';
import { usePreventRemove } from '@react-navigation/native';
import {
  AccessibilityInfo,
  Keyboard,
  Text,
  TouchableOpacity,
  View,
  type KeyboardTypeOptions,
  type ViewInstance,
} from 'react-native';
import { randomUUID } from 'expo-crypto';
import {
  FIELD_LIMITS,
  REGISTER_ALLOTMENT_COPY as COPY,
  REGISTER_ALLOTMENT_LABELS as LABELS,
  REGISTER_ALLOTMENT_LIMITS as LIMITS,
  REGISTER_ALLOTMENT_STEPS as STEPS,
  REGISTER_GRANT_COPY as GRANT_COPY,
  REGISTER_GRANT_STEPS as GRANT_STEPS,
  formatDate,
  formatMoney,
  shareCount,
  useAllotmentForm,
  useErrorSummary,
  useGrantPreparation,
  type AllotmentDocumentKind,
  type GrantDocumentKind,
  type GrantPreparationOptions,
  type OwnCompanyAppointment,
  type Person,
} from '@ledova/shared';
import { Action, Fact, FormActions, MoreToggle, Rows } from '../../components/Ledger';
import { PageScroll } from '../../components/Page';
import { PersonSelect } from '../../components/PersonSelect';
import { Checkbox, Field, FileField } from '../../components/Field';
import { useThemedStyles } from '../../contexts';
import { useCompanyStyles } from '../../hooks/useCompanyStyles';
import { orderSubmissionSession } from '../../services/orderSubmissions';
import { useLedgerStyles } from './useLedgerStyles';

type Fields = ReturnType<typeof useAllotmentForm>['fields'];
type FieldKey = Exclude<keyof Fields, 'name' | 'residentialAddress'>;

const KEYBOARDS: Partial<Record<FieldKey, KeyboardTypeOptions>> = {
  shares: 'number-pad',
  consideration: 'decimal-pad',
  receivedAmount: 'decimal-pad',
};

const GRANT_DOCUMENTS: Record<GrantDocumentKind, string> = {
  authority: GRANT_COPY.AUTHORITY_DOCUMENT,
  terms: GRANT_COPY.TERMS_DOCUMENT,
  acceptance: GRANT_COPY.ACCEPTANCE_DOCUMENT,
};

export function FormNote({ error, note }: { error: string; note?: string }) {
  const styles = useCompanyStyles();
  return (
    <>
      {!!error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
      {!!note && <Text style={styles.muted}>{note}</Text>}
    </>
  );
}

export function useStepFields<K extends string>(checks: ReturnType<typeof useErrorSummary<K>>) {
  const reveal = useContext(PageScroll);
  const target = useRef<ViewInstance>(null);
  const { attempt, claim, problems } = checks.summary;
  const first = problems[0];
  useLayoutEffect(() => {
    if (!first || !claim(attempt)) return;
    Keyboard.dismiss();
    reveal(target.current);
    AccessibilityInfo.announceForAccessibility(first.message);
  }, [attempt, claim, first, reveal]);
  return (key: K) => {
    const { id, error } = checks.field(key);
    return { error, errorRef: first?.id === id ? target : undefined };
  };
}

export function FormSteps({
  label,
  steps,
  current,
  onSelect,
  reachable,
}: {
  label: string;
  steps: readonly { id: string; label: string }[];
  current: string;
  onSelect?: (id: string) => void;
  reachable?: (id: string) => boolean;
}) {
  const reveal = useContext(PageScroll);
  const previous = useRef(current);
  const selected = useRef<string | null>(null);
  const active = useRef<ViewInstance>(null);
  useLayoutEffect(() => {
    if (previous.current === current) return;
    previous.current = current;
    if (onSelect && selected.current !== current) return;
    selected.current = null;
    if (!onSelect) reveal(active.current);
    if (active.current) AccessibilityInfo.sendAccessibilityEvent(active.current, 'focus');
  }, [current, onSelect, reveal]);
  const look = useThemedStyles((theme) => ({
    steps: { flexDirection: 'row' as const, gap: theme.spacing.smd },
    step: {
      flex: 1,
      minWidth: 0,
      gap: theme.spacing.sm,
      paddingBottom: theme.spacing.smd,
      borderBottomWidth: 2,
      borderBottomColor: theme.colors.border.subtle,
    },
    current: { borderBottomColor: theme.colors.brand.mid },
    number: {
      width: 28,
      height: 28,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      borderRadius: 14,
      backgroundColor: theme.colors.surface.tertiary,
    },
    numberCurrent: { backgroundColor: theme.colors.brand.mid },
    digit: { fontFamily: theme.fontFamily.medium, fontSize: 12, color: theme.colors.text.muted },
    digitCurrent: { color: theme.colors.utility.white },
    label: { fontFamily: theme.fontFamily.medium, fontSize: 12, lineHeight: 16, color: theme.colors.text.muted },
    labelCurrent: { color: theme.colors.text.primary },
    disabled: { opacity: 0.5 },
  }));
  return (
    <View accessibilityLabel={label} style={look.steps}>
      {steps.map((step, index) => {
        const here = step.id === current;
        const content = (
          <>
            <View style={[look.number, here && look.numberCurrent]}>
              <Text style={[look.digit, here && look.digitCurrent]}>{index + 1}</Text>
            </View>
            <Text style={[look.label, here && look.labelCurrent]}>{step.label}</Text>
          </>
        );
        if (onSelect && !here) {
          const open = reachable?.(step.id) ?? true;
          return (
            <TouchableOpacity
              key={step.id}
              accessibilityRole="button"
              accessibilityLabel={`${index + 1}. ${step.label}`}
              accessibilityState={{ disabled: !open }}
              disabled={!open}
              onPress={() => {
                selected.current = step.id;
                onSelect(step.id);
              }}
              style={[look.step, !open && look.disabled]}
            >
              {content}
            </TouchableOpacity>
          );
        }
        return (
          <View
            key={step.id}
            ref={here ? active : undefined}
            accessible
            accessibilityLabel={`${index + 1}. ${step.label}${here ? ', current step' : ''}`}
            style={[look.step, here && look.current]}
          >
            {content}
          </View>
        );
      })}
    </View>
  );
}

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
}: {
  company: string;
  token: string;
  classLabel: string;
  people: Person[];
  appointment: OwnCompanyAppointment;
  guard: () => void;
  newEffectGuard: () => void;
  blocked: boolean;
  onRecorded: (uuid: string) => Promise<unknown>;
  onHeldChange: (held: boolean) => void;
  onCancel: () => void;
  visible: boolean;
  member: string;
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

export function GrantForm({
  classLabel,
  onMemberChange,
  onEdit,
  onCancel,
  visible,
  ...options
}: Omit<GrantPreparationOptions, 'newKey' | 'session' | 'visible'> & {
  onCancel: () => void;
  visible: boolean;
  classLabel: string;
  onMemberChange: (member: string) => void;
  onEdit: () => void;
}) {
  const look = useLedgerStyles();
  const { award, people, blocked, canPrepare = true } = options;
  const model = useGrantPreparation({ ...options, newKey: randomUUID, session: orderSubmissionSession })!;
  const change = (update: (value: string) => void) => (value: string) => {
    onEdit();
    update(value);
  };
  const { checks, step } = model;
  const validation = useStepFields(checks);
  const [awardDetails, setAwardDetails] = useState(false);
  const locked = model.busy || blocked || model.held || !canPrepare;
  usePreventRemove(model.busy || model.held, () => {});
  const detailsError = !!checks.field('termsOn').error || !!checks.field('terms').error;
  const detailsOpen = awardDetails || detailsError;
  const document = (kind: GrantDocumentKind) => (
    <FileField
      label={GRANT_DOCUMENTS[kind]}
      value={model.files[kind]}
      disabled={locked}
      {...validation(`${kind}Document`)}
      onFile={(file) => model.setFiles((current) => ({ ...current, [kind]: file ?? undefined }))}
    />
  );
  return (
    <View style={[look.form, !visible && look.hidden]}>
      <FormSteps label="Non-paid issue steps" steps={GRANT_STEPS} current={step} />
      <View style={[look.fields, step !== 'person' && look.hidden]}>
        <Text accessibilityRole="header" style={look.heading}>
          Person and shares
        </Text>
        {award ? (
          <View style={look.terms}>
            <Text style={look.name}>{model.recipientName}</Text>
            <Text style={look.muted}>{shareCount(award.availableShares, 'vested')} available to issue</Text>
          </View>
        ) : (
          <PersonSelect
            label="Issue to"
            people={people.filter((row) => row.particularsRetained)}
            value={model.member}
            {...validation('member')}
            onChange={onMemberChange}
            allowNew
            disabled={locked}
          />
        )}
        {!award && model.member === 'new' && (
          <>
            <Field
              label="Name"
              value={model.name}
              maxLength={FIELD_LIMITS.NAME}
              editable={!locked}
              {...validation('name')}
              onChange={change(model.setName)}
            />
            <Field
              label="Residential address"
              value={model.address}
              maxLength={FIELD_LIMITS.RESIDENTIAL_ADDRESS}
              multiline
              editable={!locked}
              {...validation('address')}
              onChange={change(model.setAddress)}
            />
          </>
        )}
        <Field
          label={GRANT_COPY.SHARES}
          value={model.shares}
          keyboardType="number-pad"
          maxLength={FIELD_LIMITS.REGISTER_SHARES}
          editable={!locked}
          {...validation('shares')}
          onChange={change((shares) => model.setShares(shares.trim()))}
        />
        <Field
          label={GRANT_COPY.COMPANY_EVENT_ON}
          value={model.companyEventOn}
          date
          editable={!locked}
          {...validation('companyEventOn')}
          onChange={change(model.setCompanyEventOn)}
        />
      </View>
      <View style={[look.fields, step !== 'terms' && look.hidden]}>
        <Text accessibilityRole="header" style={look.heading}>
          Terms and acceptance
        </Text>
        {award ? (
          <>
            <MoreToggle
              open={detailsOpen}
              onToggle={() => {
                if (!detailsError) setAwardDetails((current) => !current);
              }}
            >
              {detailsOpen ? 'Hide award record details' : 'Show award record details'}
            </MoreToggle>
            <View style={[look.fields, !detailsOpen && look.hidden]}>
              <Text style={look.muted}>{model.recipientAddress}</Text>
              <Field
                label={GRANT_COPY.TERMS_ON}
                value={model.retainedDate}
                editable={false}
                {...validation('termsOn')}
                onChange={() => undefined}
              />
              <Field
                label={GRANT_COPY.TERMS}
                value={model.retainedSummary}
                multiline
                rows={3}
                editable={false}
                {...validation('terms')}
                onChange={() => undefined}
              />
            </View>
          </>
        ) : (
          <>
            <Field
              label={GRANT_COPY.TERMS_ON}
              value={model.retainedDate}
              date
              editable={!locked}
              {...validation('termsOn')}
              onChange={model.setTermsOn}
            />
            <Field
              label={GRANT_COPY.TERMS}
              value={model.terms}
              multiline
              rows={3}
              maxLength={FIELD_LIMITS.TERMS}
              editable={!locked}
              {...validation('terms')}
              onChange={model.setTerms}
            />
            {document('terms')}
          </>
        )}
        <Checkbox
          label={GRANT_COPY.ACCEPTANCE_REQUIRED}
          checked={model.acceptanceRequired}
          disabled={locked}
          error={null}
          onChange={model.setAcceptanceRequired}
        />
        {model.documentKinds.includes('acceptance') && document('acceptance')}
      </View>
      <View style={[look.fields, step !== 'review' && look.hidden]}>
        <Text accessibilityRole="header" style={look.heading}>
          Issue summary
        </Text>
        <Rows>
          <Fact inline label="Issue to">
            {model.recipientName ?? ''}
          </Fact>
          <Fact inline label="Share class">
            {classLabel}
          </Fact>
          <Fact inline label="Shares">
            {shareCount(model.shares)}
          </Fact>
          <Fact inline label={GRANT_COPY.COMPANY_EVENT_ON}>
            {formatDate(model.companyEventOn)}
          </Fact>
          <Fact inline label={GRANT_COPY.TERMS_ON}>
            {formatDate(model.retainedDate)}
          </Fact>
          <Fact inline label="Agreement">
            {award ? 'Retained award agreement' : (model.files.terms?.name ?? '')}
          </Fact>
          {model.acceptanceRequired && (
            <Fact inline label="Acceptance">
              {model.files.acceptance?.name ?? ''}
            </Fact>
          )}
        </Rows>
        <Text accessibilityRole="header" style={look.heading}>
          Company authority
        </Text>
        <Field
          label={GRANT_COPY.DIRECTOR}
          value={model.approvingDirector}
          maxLength={FIELD_LIMITS.DIRECTOR}
          editable={!locked}
          {...validation('director')}
          onChange={model.setApprovingDirector}
        />
        <Field
          label={GRANT_COPY.AUTHORITY_REFERENCE}
          value={model.authorityReference}
          maxLength={FIELD_LIMITS.REFERENCE}
          editable={!locked}
          {...validation('reference')}
          onChange={model.setAuthorityReference}
        />
        <Field
          label={GRANT_COPY.REASON}
          value={model.reason}
          multiline
          rows={3}
          maxLength={FIELD_LIMITS.REASON}
          editable={!locked}
          {...validation('reason')}
          onChange={model.setReason}
        />
        {document('authority')}
      </View>
      <FormNote
        error={model.error}
        note={
          model.held
            ? 'Recover the original preparation before starting another. Preparation creates no issued shares.'
            : undefined
        }
      />
      <FormActions>
        {step !== 'person' && (
          <Action
            label="Back"
            disabled={locked}
            onPress={() => {
              Keyboard.dismiss();
              model.back();
            }}
          />
        )}
        <Action
          label="Cancel"
          accessibilityLabel="Cancel (non-paid issue)"
          disabled={model.busy || model.held}
          onPress={() => {
            Keyboard.dismiss();
            onCancel();
          }}
        />
        <Action
          primary
          label={
            model.busy
              ? 'Preparing grant…'
              : model.held
                ? 'Recover preparation'
                : step !== 'review'
                  ? 'Continue'
                  : award
                    ? 'Prepare issue'
                    : GRANT_COPY.SUBMIT
          }
          accessibilityLabel={!model.busy && model.held ? 'Recover preparation (original grant)' : undefined}
          disabled={blocked || (!model.held && !canPrepare)}
          onPress={() => {
            Keyboard.dismiss();
            model.advance();
          }}
        />
      </FormActions>
    </View>
  );
}
