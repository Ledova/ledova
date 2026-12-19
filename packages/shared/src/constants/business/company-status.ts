import type { CompanyStatus } from '../../types';
export const COMPANY_STATUS_TONES = new Map<string, 'done' | 'waiting'>([
  ['active', 'done'],
  ['draft', 'waiting'],
  ['warning', 'waiting'],
] satisfies [CompanyStatus, 'done' | 'waiting'][]);
