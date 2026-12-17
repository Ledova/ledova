import type { RegisterDecisionKind } from '../../types';

export const REGISTER_TRANSFER_UNMET_COPY: Record<string, string> = {
  appointment_capability_required: 'Your appointment does not include this step.',
  transfer_decided: 'This transfer has already been applied or rejected.',
  already_approved: 'This transfer already has a current approval.',
  approval_required: 'Approve this transfer before applying it.',
  approval_lapsed: 'The approving appointment has ended. Approve the transfer again before applying it.',
  evidence_unavailable: 'A retained document no longer matches its record. Prepare a new transfer.',
  company_provided_evidence_required: 'This transfer must retain the company’s evidence.',
  imported_register_required: 'This transfer requires an imported register for this share class.',
  class_transfers_restricted:
    'This share class is recorded as non-transferable. Ask the company to review its class settings.',
  sufficient_holding_required: 'The transferor no longer holds enough shares for this transfer.',
  share_limit_required: 'The recipient holding exceeds the supported share limit.',
  company_event_date_required:
    'The company event date was not recorded. Reject this preparation and prepare it again with the company’s date.',
  company_event_date_in_future: 'The company event date cannot be after today (UTC).',
  effective_date_before_latest_entry:
    'The company event date is before a later register event. Delete the later entries first, or correct the copied opening for a date before it.',
  identified_company_member_required: 'Both parties must be identified members of this company.',
  member_particulars_changed: 'A party’s particulars changed. Reject this transfer and prepare a new one.',
  member_reference_conflict:
    'The proposed new recipient already exists. Prepare a transfer to their existing member ID.',
  director_is_party: 'The approving director is a party to the transfer. Another director must approve it.',
  reason_required: 'Give a reason for rejection.',
  reason_not_allowed: 'Approval and application take no reason.',
};

export const REGISTER_TRANSFER_STEPS = [
  {
    id: 'people',
    label: 'Details',
    fields: ['fromMember', 'toMember', 'name', 'residentialAddress', 'shares', 'companyEventOn'],
  },
  {
    id: 'documents',
    label: 'Documents',
    fields: ['signedOn', 'lodgedOn', 'terms', 'instrumentDocument'],
  },
  {
    id: 'review',
    label: 'Review',
    fields: ['approvingDirector', 'authorityReference', 'reason', 'authorityDocument'],
  },
] as const;

export const REGISTER_TRANSFER_COPY = {
  PREPARE: 'Transfer',
  SUBMIT: 'Prepare transfer',
  PREPARED: 'Non-paid transfer prepared.',
  EMPTY: 'No transfers recorded for this class yet.',
  READ_ONLY_NOTE: 'Changing transfers requires company permission.',
  FROM: 'From',
  TO: 'To',
  ADDRESS: 'Recipient residential address',
  SHARES: 'Shares to transfer',
  SIGNED_ON: 'Instrument signed on',
  LODGED_ON: 'Instrument lodged with the company on',
  TERMS: 'Non-paid transfer terms',
  DIRECTOR: 'Approving director',
  AUTHORITY_REFERENCE: 'Company authority reference',
  REASON: 'Reason for transfer',
  PROVIDED_BY_COMPANY: 'The instrument, authority, terms and particulars are provided by the company.',
  COMPANY_EVENT_ON: 'Company transfer date',
  STAGES: { submitted: 'Prepared', approved: 'Approved', applied: 'Applied', rejected: 'Rejected' } as Record<
    string,
    string
  >,
  DECISIONS: { approve: 'Approve', apply: 'Apply', reject: 'Reject' } as Record<RegisterDecisionKind, string>,
  CONFIRMATIONS: {
    approve: 'Approve the exact parties, shares, instrument, dates and company authority shown.',
    apply: 'Record the authorised transfer once, moving shares between these members and preserving issued supply.',
    reject: 'Reject this transfer with the reason given.',
  } as Record<RegisterDecisionKind, string>,
  REJECTION_REASON: 'Reason for rejection',
  PREPARATION_RECEIPT_FAILED:
    'The prepared transfer could not be confirmed. Check the register before preparing again.',
  DECISION_RECEIPT_FAILED: 'The decision could not be confirmed. Refresh transfers before retrying.',
  PREVIEW_FAILED: 'The decision could not be previewed. Refresh and try again.',
  DECIDE_FAILED: 'The decision response could not be confirmed. Refresh transfers to read the outcome before retrying.',
};
