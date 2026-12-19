import type { QueryState } from '@tanstack/react-query';

export function queryStateReady(state?: Pick<QueryState, 'status' | 'fetchStatus'>) {
  return state?.status === 'success' && state.fetchStatus === 'idle';
}
