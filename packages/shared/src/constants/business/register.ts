import type { ApiComponents } from '../../generated/api';

type HolderType = ApiComponents['schemas']['HolderTypeEnum'];

export const HOLDER_TYPE_LABELS: Record<HolderType, string> = {
  member: 'Member',
  unidentified: 'Unidentified',
};

export const REGISTER_MEMBER_DOCUMENT_CATEGORIES: Record<
  ApiComponents['schemas']['RegisterMemberDocumentCategoryEnum'],
  string
> = {
  share_certificate: 'Share certificate',
  shareholder_agreement: 'Shareholder agreement',
  subscription_agreement: 'Subscription agreement',
  other: 'Other supporting document',
};

export const REGISTER_MEMBER_DOCUMENT_CATEGORY_OPTIONS: readonly {
  value: ApiComponents['schemas']['RegisterMemberDocumentCategoryEnum'];
  label: string;
}[] = Object.entries(REGISTER_MEMBER_DOCUMENT_CATEGORIES).map(([value, label]) => ({
  value: value as ApiComponents['schemas']['RegisterMemberDocumentCategoryEnum'],
  label,
}));

export const REGISTER_COMMON_UNMET_COPY = {
  appointment_capability_required: 'Your appointment does not include this step.',
  company_event_date_required:
    'The company event date was not recorded. Reject this preparation and prepare it again with the company’s date.',
  company_event_date_in_future: 'The company event date cannot be after today (UTC).',
  effective_date_before_latest_entry:
    'The company event date is before a later register event. Delete the later entries first, or correct the copied opening for a date before it.',
  reason_not_allowed: 'Approval and application take no reason.',
};

export const STAGE_TONES: Record<string, 'waiting' | 'moving' | 'done' | 'closed'> = {
  submitted: 'waiting',
  approved: 'moving',
  applied: 'done',
  rejected: 'closed',
};

export const REGISTER_COPY = {
  STEP_CHANGED: 'Your appointment for this step changed or could not be checked. Cancel and start this decision again.',
  DOWNLOAD_FAILED: 'The file could not be downloaded. Try again.',
  NOT_OPENED_NOTE:
    'The register for this share class has not been opened yet, so no members are listed. An applied register ' +
    'opening or register import starts it.',
  NO_REGISTER:
    'There is no company register to show. Share classes appear here for companies you own or where your company ' +
    'appointment includes register access.',
  FORMER_TITLE: 'Former-member history',
  FORMER_NOTE:
    'Each row retains the particulars and holding when membership ceased. A return keeps the same member ID and its recorded return date.',
  UNIDENTIFIED_NOTE: 'No particulars are recorded for this member, so no name is shown.',
} as const;
