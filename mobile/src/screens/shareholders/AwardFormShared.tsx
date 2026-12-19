import { Text } from 'react-native';
import {
  REGISTER_AWARD_COPY as COPY,
  type useAwardAdjustmentForm,
  type useAwardForm,
  type useAwardVestingForm,
} from '@ledova/shared';
import { ErrorText } from '../../components/Ledger';
import { useCompanyStyles } from '../../hooks/useCompanyStyles';

export type AwardFormProps = Omit<Parameters<typeof useAwardForm>[0], 'newKey' | 'session'> & { onCancel: () => void };
export type AwardVestingFormProps = Omit<Parameters<typeof useAwardVestingForm>[0], 'newKey' | 'session'> & {
  onCancel: () => void;
};
export type AwardAdjustmentFormProps = Omit<Parameters<typeof useAwardAdjustmentForm>[0], 'newKey' | 'session'> & {
  onCancel: () => void;
};

export function FormFailure({ error, held }: { error: string; held: boolean }) {
  const styles = useCompanyStyles();
  return (
    <>
      <ErrorText>{error}</ErrorText>
      {held && <Text style={styles.muted}>{COPY.RECOVERY_NOTE}</Text>}
    </>
  );
}
