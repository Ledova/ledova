import { Keyboard, Text, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { FIELD_LIMITS, REGISTER_AWARD_COPY as COPY, useAwardForm, useErrorSummary } from '@ledova/shared';
import { Action, FormActions } from '../../components/Ledger';
import { Field, FileField, FormError } from '../../components/Field';
import { PersonSelect } from '../../components/PersonSelect';
import { useFormStyles } from '../../hooks/useCompanyStyles';
import { orderSubmissionSession } from '../../services/orderSubmissions';
import type { AwardFormProps } from './AwardFormShared';
import { useShareholderStyles } from './useShareholderStyles';

export function AwardForm({
  company,
  token,
  people,
  appointment,
  guard,
  blocked,
  onRecorded,
  onCancel,
  onHeldChange,
  visible = true,
  canPrepare = true,
}: AwardFormProps) {
  const look = useShareholderStyles();
  const form = useFormStyles();
  const award = useAwardForm({
    company,
    token,
    people,
    appointment,
    guard,
    blocked,
    onRecorded,
    onHeldChange,
    visible,
    canPrepare,
    newKey: randomUUID,
    session: orderSubmissionSession,
  });
  const checks = useErrorSummary(award.problems);
  const locked = award.busy || blocked || award.held || !canPrepare;
  const cancel = (
    <Action
      label="Cancel"
      accessibilityLabel="Cancel (award preparation)"
      disabled={award.busy || blocked || award.held}
      onPress={() => {
        Keyboard.dismiss();
        onCancel();
      }}
    />
  );
  if (!visible) return <FormActions>{cancel}</FormActions>;
  return (
    <View style={form.ruled}>
      <View style={form.fields}>
        <PersonSelect
          label="Recipient"
          people={people.filter((row) => row.particularsRetained)}
          value={award.member}
          onChange={award.setMember}
          allowNew
          disabled={locked}
        />
        <Field
          label={COPY.SHARES}
          value={award.shares}
          keyboardType="number-pad"
          maxLength={FIELD_LIMITS.REGISTER_SHARES}
          editable={!locked}
          error={checks.field('shares').error}
          onChange={(shares) => award.setShares(shares.trim())}
        />
        {award.member === 'new' && (
          <>
            <Field
              label="Name"
              value={award.name}
              maxLength={FIELD_LIMITS.NAME}
              editable={!locked}
              error={checks.field('name').error}
              onChange={award.setName}
            />
            <Field
              label="Residential address"
              value={award.address}
              maxLength={FIELD_LIMITS.RESIDENTIAL_ADDRESS}
              multiline
              editable={!locked}
              error={checks.field('address').error}
              onChange={award.setAddress}
            />
          </>
        )}
      </View>
      <View style={form.ruled}>
        <Text accessibilityRole="header" style={look.heading}>
          Agreement
        </Text>
        <Field
          label="Date"
          value={award.termsOn}
          date
          editable={!locked}
          error={checks.field('termsOn').error}
          onChange={award.setTermsOn}
        />
        <FileField
          label="Document"
          value={award.file}
          disabled={locked}
          error={checks.field('file').error}
          onFile={award.setFile}
        />
        <Field
          label="Terms"
          value={award.terms}
          multiline
          rows={4}
          maxLength={FIELD_LIMITS.TERMS}
          editable={!locked}
          error={checks.field('terms').error}
          onChange={award.setTerms}
        />
      </View>
      <View style={form.ruled}>
        <Text accessibilityRole="header" style={look.heading}>
          Vesting
        </Text>
        <View style={form.fields}>
          <Field
            label="Schedule"
            value={award.schedule}
            multiline
            rows={6}
            maxLength={FIELD_LIMITS.TERMS}
            editable={!locked}
            error={checks.field('schedule').error}
            onChange={award.setSchedule}
          />
          <Text style={look.muted}>
            Record each actual vesting event separately; dates do not vest or issue shares.
          </Text>
        </View>
      </View>
      <FormError error={award.error} note={award.held ? COPY.RECOVERY_NOTE : undefined} />
      <FormActions>
        {cancel}
        <Action
          primary
          label={award.busy ? 'Recording award…' : COPY.SUBMIT}
          disabled={award.busy || blocked || (!award.held && !canPrepare)}
          onPress={() => {
            if (!award.held && !checks.check()) return;
            Keyboard.dismiss();
            void award.submit();
          }}
        />
      </FormActions>
    </View>
  );
}
