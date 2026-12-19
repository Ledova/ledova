import type { ClassRightsAttributes } from '../types';

type Choice = { value: string; label: string };
type RightsField = {
  key: string;
  label: string;
  kind?: 'decimal' | 'select' | 'checkbox' | 'conditions';
  types?: readonly string[];
  options?: readonly Choice[];
  positive?: boolean;
  hint?: string;
};
export type RightsGroup = {
  key: keyof ClassRightsAttributes;
  label: string;
  options: readonly Choice[];
  fields: readonly RightsField[];
  measure?: { label: string; options: readonly Choice[] };
};

export const UNKNOWN = { value: 'not_recorded', label: 'Not recorded' };
const CUSTOM = { value: 'custom', label: 'Custom terms' };
const CONDITIONS = { key: 'conditions', label: 'Conditions', kind: 'conditions' } as const;

export const RIGHTS_GROUPS: readonly RightsGroup[] = [
  {
    key: 'voting',
    label: 'Voting',
    options: [
      UNKNOWN,
      { value: 'general', label: 'General voting' },
      { value: 'conditional', label: 'Limited or conditional voting' },
      { value: 'no_general_vote', label: 'No general voting' },
      CUSTOM,
    ],
    fields: [
      {
        key: 'votesPerShare',
        label: 'Votes per share on a poll',
        kind: 'decimal',
        positive: true,
        types: ['general', 'conditional'],
      },
      CONDITIONS,
    ],
  },
  {
    key: 'dividends',
    label: 'Dividends',
    options: [
      UNKNOWN,
      { value: 'participating', label: 'Participates when declared' },
      { value: 'preferential', label: 'Preferential entitlement' },
      { value: 'none', label: 'No dividend entitlement' },
      CUSTOM,
    ],
    measure: {
      label: 'Preference measure',
      options: [UNKNOWN, { value: 'rate', label: 'Rate' }, { value: 'amount', label: 'Fixed amount' }],
    },
    fields: [
      { key: 'rate', label: 'Rate (%)', kind: 'decimal', types: ['preferential'] },
      { key: 'amount', label: 'Amount', kind: 'decimal', types: ['preferential'] },
      { key: 'basis', label: 'Calculation basis', types: ['preferential'] },
      { key: 'currency', label: 'Currency', types: ['preferential'] },
      {
        key: 'cumulative',
        label: 'Accumulation',
        kind: 'select',
        types: ['preferential'],
        options: [
          UNKNOWN,
          { value: 'cumulative', label: 'Cumulative' },
          { value: 'non_cumulative', label: 'Non-cumulative' },
        ],
      },
      CONDITIONS,
    ],
  },
  {
    key: 'capital',
    label: 'Capital on winding-up',
    options: [
      UNKNOWN,
      { value: 'residual', label: 'Participates in remaining assets' },
      { value: 'preferential', label: 'Preferential entitlement' },
      CUSTOM,
    ],
    measure: {
      label: 'Preference measure',
      options: [UNKNOWN, { value: 'multiple', label: 'Multiple' }, { value: 'amount', label: 'Fixed amount' }],
    },
    fields: [
      { key: 'multiple', label: 'Multiple', kind: 'decimal', positive: true, types: ['preferential'] },
      { key: 'amount', label: 'Amount', kind: 'decimal', types: ['preferential'] },
      { key: 'basis', label: 'Calculation basis', types: ['preferential'] },
      { key: 'currency', label: 'Currency', types: ['preferential'] },
      { key: 'ranking', label: 'Priority relative to other classes', types: ['preferential'] },
      {
        key: 'participation',
        label: 'Further participation',
        kind: 'select',
        types: ['preferential'],
        options: [
          UNKNOWN,
          { value: 'non_participating', label: 'No further participation' },
          { value: 'participating', label: 'Participates after preference' },
          { value: 'capped', label: 'Participates up to a cap' },
        ],
      },
      { key: 'cap', label: 'Participation cap', types: ['preferential'] },
      CONDITIONS,
    ],
  },
  {
    key: 'transfers',
    label: 'Transfers',
    options: [
      UNKNOWN,
      { value: 'restricted', label: 'Restrictions apply' },
      { value: 'no_class_restrictions', label: 'No class-specific restrictions' },
      CUSTOM,
    ],
    fields: [
      { key: 'boardConsent', label: 'Board consent', kind: 'checkbox', types: ['restricted'] },
      { key: 'preEmption', label: 'Transfer pre-emption', kind: 'checkbox', types: ['restricted'] },
      CONDITIONS,
    ],
  },
  {
    key: 'conversion',
    label: 'Conversion',
    options: [
      UNKNOWN,
      { value: 'convertible', label: 'Convertible under its terms' },
      { value: 'none', label: 'No conversion right' },
      CUSTOM,
    ],
    fields: [
      { key: 'targetClass', label: 'Converts into class', types: ['convertible'] },
      {
        key: 'ratio',
        label: 'Target shares per share',
        hint: 'A ratio of 1 records one target share for each share converted.',
        kind: 'decimal',
        positive: true,
        types: ['convertible'],
      },
      CONDITIONS,
    ],
  },
  {
    key: 'redemption',
    label: 'Redemption',
    options: [
      UNKNOWN,
      { value: 'redeemable', label: 'Redeemable under its terms' },
      { value: 'not_redeemable', label: 'Not redeemable' },
      CUSTOM,
    ],
    fields: [
      {
        key: 'trigger',
        label: 'Redemption initiated by',
        kind: 'select',
        types: ['redeemable'],
        options: [
          UNKNOWN,
          { value: 'company', label: 'Company' },
          { value: 'holder', label: 'Shareholder' },
          { value: 'event', label: 'Specified event' },
          CUSTOM,
        ],
      },
      { ...CONDITIONS, hint: 'Record when redemption applies and its price or calculation basis.' },
    ],
  },
];
