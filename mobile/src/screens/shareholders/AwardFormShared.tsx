import type { useAwardAdjustmentForm, useAwardForm, useAwardVestingForm } from '@ledova/shared';

export type AwardFormProps = Omit<Parameters<typeof useAwardForm>[0], 'newKey' | 'session'> & { onCancel: () => void };
export type AwardVestingFormProps = Omit<Parameters<typeof useAwardVestingForm>[0], 'newKey' | 'session'> & {
  onCancel: () => void;
};
export type AwardAdjustmentFormProps = Omit<Parameters<typeof useAwardAdjustmentForm>[0], 'newKey' | 'session'> & {
  onCancel: () => void;
};
