import type { RegisterDecisionKind } from '../../types';
import { FIELD_LIMITS } from './field-limits';

export const REGISTER_ALLOTMENT_COPY = {
  SUBMIT: 'Prepare allotment',
  RECEIPT_NOTE: 'Receipt is attested by the company. Ledova has not verified or collected this money.',
  READ_ONLY_NOTE: 'Preparation, approval and application each require current company authority for that step.',
  SHARES: 'Shares to allot',
  CONSIDERATION: 'Full consideration (AUD)',
  OWNERSHIP_TITLE: 'Ownership if recorded',
  UNIT_PRICE: 'Derived price per share',
  OWNERSHIP_UNAVAILABLE: 'The ownership preview could not be confirmed. Refresh and try again.',
  RECEIVED_AMOUNT: 'Company-reported amount received (AUD)',
  RECEIVED_ON: 'Company-reported receipt date',
  AGREEMENT_REFERENCE: 'External agreement reference',
  AGREEMENT_ON: 'Agreement dated on',
  TERMS: 'External agreement terms',
  DIRECTOR: 'Approving director',
  AUTHORITY_REFERENCE: 'Company authority reference',
  REASON: 'Reason for allotment',
  DOCUMENTS: { authority: 'Authority document', agreement: 'Agreement document', receipt: 'Receipt evidence' },
  COMPANY_EVENT_ON: 'Company issue date',
  RECOVERY_NOTE: 'If a response is interrupted, recover the same request before starting another allotment.',
  STAGES: { submitted: 'Prepared', approved: 'Approved', applied: 'Applied', rejected: 'Rejected' } as Record<
    string,
    string
  >,
  DECISIONS: { approve: 'Approve', apply: 'Apply', reject: 'Reject' } as Record<RegisterDecisionKind, string>,
  CONFIRMATIONS: {
    approve:
      'Approve this exact member, class, whole quantity, AUD consideration, company-recorded receipt, agreement and company instruction.',
    apply:
      'Apply the approved fully paid allotment once, recording the ISSUE and increasing the member’s holding and issued supply.',
    reject: 'Reject this allotment. Its agreement and company receipt remain recorded; no refund is performed.',
  } as Record<RegisterDecisionKind, string>,
  REJECTION_REASON: 'Reason for rejection',
  PREPARATION_RECEIPT_FAILED:
    'The allotment response could not be confirmed. Recover the same request before preparing another.',
  PREVIEW_FAILED: 'The allotment decision could not be previewed. Refresh and try again.',
  DECIDE_FAILED:
    'The decision response could not be confirmed. Recover its original receipt before starting another decision.',
  DECISION_RECEIPT_FAILED: 'The allotment decision receipt does not match the confirmed instruction.',
};

export const REGISTER_ALLOTMENT_STEPS = [
  {
    id: 'person',
    label: 'Person and shares',
    fields: ['member', 'name', 'residentialAddress', 'shares', 'consideration'],
  },
  {
    id: 'agreement',
    label: 'Agreement and receipt',
    fields: [
      'agreementReference',
      'agreementOn',
      'terms',
      'agreementDocument',
      'receivedAmount',
      'receivedOn',
      'receiptDocument',
    ],
  },
  {
    id: 'review',
    label: 'Company authority and review',
    fields: ['companyEventOn', 'approvingDirector', 'authorityReference', 'reason', 'authorityDocument'],
  },
] as const;

export const REGISTER_ALLOTMENT_LABELS = {
  shares: REGISTER_ALLOTMENT_COPY.SHARES,
  companyEventOn: REGISTER_ALLOTMENT_COPY.COMPANY_EVENT_ON,
  consideration: REGISTER_ALLOTMENT_COPY.CONSIDERATION,
  receivedAmount: REGISTER_ALLOTMENT_COPY.RECEIVED_AMOUNT,
  agreementReference: REGISTER_ALLOTMENT_COPY.AGREEMENT_REFERENCE,
  agreementOn: REGISTER_ALLOTMENT_COPY.AGREEMENT_ON,
  receivedOn: REGISTER_ALLOTMENT_COPY.RECEIVED_ON,
  terms: REGISTER_ALLOTMENT_COPY.TERMS,
  approvingDirector: REGISTER_ALLOTMENT_COPY.DIRECTOR,
  authorityReference: REGISTER_ALLOTMENT_COPY.AUTHORITY_REFERENCE,
  reason: REGISTER_ALLOTMENT_COPY.REASON,
};

export const REGISTER_ALLOTMENT_LIMITS: Partial<Record<keyof typeof REGISTER_ALLOTMENT_LABELS, number>> = {
  shares: FIELD_LIMITS.REGISTER_SHARES,
  consideration: FIELD_LIMITS.AMOUNT,
  receivedAmount: FIELD_LIMITS.AMOUNT,
  agreementReference: FIELD_LIMITS.REFERENCE,
  terms: FIELD_LIMITS.TERMS,
  approvingDirector: FIELD_LIMITS.DIRECTOR,
  authorityReference: FIELD_LIMITS.REFERENCE,
  reason: FIELD_LIMITS.REASON,
};

export const REGISTER_ALLOTMENT_UNMET_COPY: Record<string, string> = {
  appointment_capability_required: 'Your appointment does not include this step.',
  allotment_decided: 'This allotment has already been applied or rejected.',
  already_approved: 'This allotment already has a current approval.',
  approval_required: 'Approve this allotment before applying it.',
  approval_lapsed: 'The approver’s appointment has ended. Approve this allotment again before applying it.',
  evidence_unavailable: 'The retained evidence no longer matches its record.',
  company_provided_evidence_required: 'Agreement, receipt and authority evidence must be provided by the company.',
  imported_register_required: 'This requires an opened, imported register for this share class.',
  share_limit_required: 'This allotment exceeds the supported share limit.',
  company_event_date_required:
    'The company event date was not recorded. Reject this preparation and prepare it again with the company’s date.',
  company_event_date_in_future: 'The company event date cannot be after today (UTC).',
  effective_date_before_latest_entry:
    'The company event date is before a later register event. Delete the later entries first, or correct the copied opening for a date before it.',
  approving_director_conflict: 'The recipient cannot be the approving director.',
  member_reference_conflict: 'This new member already exists. Prepare a new instruction.',
  identified_company_member_required: 'Select an identified member of this company.',
  member_particulars_changed: 'Member particulars changed. Prepare a new instruction.',
  fully_paid_company_receipt_required: 'The company-recorded receipt must equal the full AUD consideration.',
  reason_required: 'Give a reason for rejection.',
  reason_not_allowed: 'Approval and application take no reason.',
};
