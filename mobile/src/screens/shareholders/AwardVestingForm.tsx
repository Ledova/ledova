import { Keyboard, Text, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { FIELD_LIMITS, REGISTER_AWARD_COPY as COPY, useAwardVestingForm, useErrorSummary } from '@ledova/shared';
import { Action, FormActions } from '../../components/Ledger';
import { Field, FileField, FormError } from '../../components/Field';
import { useFormStyles } from '../../hooks/useCompanyStyles';
import { orderSubmissionSession } from '../../services/orderSubmissions';
import type { AwardVestingFormProps } from './AwardFormShared';
import { useShareholderStyles } from './useShareholderStyles';

export function AwardVestingForm({
  award,
  appointment,
  guard,
  blocked,
  onRecorded,
  onCancel,
  onHeldChange,
  visible = true,
  canPrepare = true,
}: AwardVestingFormProps) {
  const look = useShareholderStyles();
  const form = useFormStyles();
  const vesting = useAwardVestingForm({
    award,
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
  const checks = useErrorSummary(vesting.problems);
  const locked = vesting.busy || blocked || vesting.held || !canPrepare;
  const cancel = (
    <Action
      label="Cancel"
      accessibilityLabel={visible ? `Cancel (vesting for ${award.recipientName})` : 'Cancel (vesting recovery)'}
      disabled={vesting.busy || blocked || vesting.held}
      onPress={() => {
        Keyboard.dismiss();
        onCancel();
      }}
    />
  );
  if (!visible) return <FormActions>{cancel}</FormActions>;
  return (
    <View style={form.ruled}>
      <Text accessibilityRole="header" style={look.heading}>
        Record vesting
      </Text>
      <Field
        label="Shares in this event"
        value={vesting.shares}
        keyboardType="number-pad"
        maxLength={FIELD_LIMITS.REGISTER_SHARES}
        editable={!locked}
        error={checks.field('shares').error}
        onChange={(shares) => vesting.setShares(shares.trim())}
      />
      <Field
        label="Vesting date"
        value={vesting.vestedOn}
        date
        editable={!locked}
        error={checks.field('vestedOn').error}
        onChange={vesting.setVestedOn}
      />
      <FileField
        label="Document"
        value={vesting.file}
        disabled={locked}
        error={checks.field('file').error}
        onFile={vesting.setFile}
      />
      <FormError error={vesting.error} note={vesting.held ? COPY.RECOVERY_NOTE : undefined} />
      <FormActions>
        {cancel}
        <Action
          primary
          label={vesting.busy ? 'Recording vesting…' : 'Record vesting'}
          disabled={vesting.busy || blocked || (!vesting.held && !canPrepare)}
          onPress={() => {
            if (!vesting.held && !checks.check()) return;
            Keyboard.dismiss();
            void vesting.submit();
          }}
        />
      </FormActions>
    </View>
  );
}
