import { useCallback } from 'react';
import { STAGE_TONES, recordGroup, type RecordGrouping } from '@ledova/shared';

export function stageStatus<Stage extends string>(stage: Stage, stages: Partial<Record<Stage, string>>) {
  return {
    tone: STAGE_TONES[stage] ?? 'waiting',
    label: stages[stage] ?? stage,
  };
}

export function decisionStatus<Stage extends string>(
  stage: Stage,
  grouping: RecordGrouping,
  stages: Partial<Record<Stage, string>>,
  approvedLabel?: string,
) {
  if (recordGroup(grouping, stage) !== 'decide') return undefined;
  const status = stageStatus(stage, stages);
  return stage === 'approved' && approvedLabel ? { ...status, label: approvedLabel } : status;
}

export function useRecordReviewChange(uuid: string, onReviewChange: (uuid: string, open: boolean) => void) {
  return useCallback((open: boolean) => onReviewChange(uuid, open), [uuid, onReviewChange]);
}
