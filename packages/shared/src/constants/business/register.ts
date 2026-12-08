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

export const TECHNICAL_SHARE_LIMIT = (2n ** 256n - 1n).toString();

export const STAGE_TONES: Record<string, 'waiting' | 'moving' | 'done' | 'closed'> = {
  submitted: 'waiting',
  approved: 'moving',
  applied: 'done',
  rejected: 'closed',
};

export const REGISTER_COPY = {
  QUANTITY_GUARD: 'Internal quantity guard',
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
