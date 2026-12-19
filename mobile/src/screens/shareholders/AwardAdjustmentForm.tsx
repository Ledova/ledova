import { Keyboard, Text, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import {
  FIELD_LIMITS,
  REGISTER_AWARD_COPY as COPY,
  UPLOAD_RULE,
  useAwardAdjustmentForm,
  useErrorSummary,
} from '@ledova/shared';
import { Action, FormActions } from '../../components/Ledger';
import { Field, FileField, FormError } from '../../components/Field';
import { useCompanyStyles, useFormStyles } from '../../hooks/useCompanyStyles';
import { orderSubmissionSession } from '../../services/orderSubmissions';
import type { AwardAdjustmentFormProps } from './AwardFormShared';

export function AwardAdjustmentForm(props: AwardAdjustmentFormProps) {
  const styles = useCompanyStyles();
  const form = useFormStyles();
  const change = useAwardAdjustmentForm({ ...props, newKey: randomUUID, session: orderSubmissionSession });
  const checks = useErrorSummary(change.problems);
  const locked = change.busy || props.blocked || change.held || !props.canPrepare;
  const cancel = (
    <Action
      label="Cancel"
      accessibilityLabel={
        props.visible
          ? `Cancel (entitlement change for ${props.award.recipientName})`
          : 'Cancel (entitlement change recovery)'
      }
      disabled={change.busy || props.blocked || change.held}
      onPress={() => {
        Keyboard.dismiss();
        props.onCancel();
      }}
    />
  );
  if (!props.visible) return <FormActions>{cancel}</FormActions>;
  return (
    <View style={form.ruled}>
      <Text style={styles.muted}>{props.vesting ? COPY.REVERSAL_NOTE : COPY.END_NOTE}</Text>
      {!!props.vesting && <Text style={styles.text}>Original vesting: {props.vestingLabel}</Text>}
      {props.vesting ? (
        <Field
          label={COPY.REVERSED_SHARES}
          value={change.reversedShares}
          keyboardType="number-pad"
          maxLength={FIELD_LIMITS.REGISTER_SHARES}
          editable={!locked}
          error={checks.field('reversedShares').error}
          onChange={(shares) => change.setReversedShares(shares.trim())}
        />
      ) : (
        <>
          <Field
            label={COPY.END_UNVESTED}
            value={change.unvestedShares}
            keyboardType="number-pad"
            maxLength={FIELD_LIMITS.REGISTER_SHARES}
            editable={!locked}
            error={checks.field('unvestedShares').error}
            onChange={(shares) => change.setUnvestedShares(shares.trim())}
          />
          <Field
            label={COPY.END_VESTED}
            value={change.vestedShares}
            keyboardType="number-pad"
            maxLength={FIELD_LIMITS.REGISTER_SHARES}
            editable={!locked}
            error={checks.field('vestedShares').error}
            onChange={(shares) => change.setVestedShares(shares.trim())}
          />
        </>
      )}
      <Field
        label={COPY.COMPANY_EVENT_ON}
        value={change.companyEventOn}
        date
        editable={!locked}
        error={checks.field('companyEventOn').error}
        onChange={change.setCompanyEventOn}
      />
      <Field
        label={COPY.REASON}
        value={change.reason}
        multiline
        maxLength={FIELD_LIMITS.REASON}
        editable={!locked}
        error={checks.field('reason').error}
        onChange={change.setReason}
      />
      <FileField
        label={COPY.ADJUSTMENT_DOCUMENT}
        value={change.file}
        hint={UPLOAD_RULE.HINT}
        disabled={locked}
        error={checks.field('file').error}
        onFile={change.setFile}
      />
      <FormError error={change.error} note={change.held ? COPY.RECOVERY_NOTE : undefined} />
      <FormActions>
        {cancel}
        <Action
          primary
          label={change.busy ? 'Recording change…' : props.vesting ? COPY.REVERSE : COPY.END}
          disabled={change.busy || props.blocked || (!change.held && !props.canPrepare)}
          onPress={() => {
            if (!change.held && !checks.check()) return;
            Keyboard.dismiss();
            void change.submit();
          }}
        />
      </FormActions>
    </View>
  );
}
