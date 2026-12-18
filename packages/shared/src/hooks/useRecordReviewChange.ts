import { useCallback } from 'react';

export function useRecordReviewChange(uuid: string, onReviewChange: (uuid: string, open: boolean) => void) {
  return useCallback((open: boolean) => onReviewChange(uuid, open), [uuid, onReviewChange]);
}
