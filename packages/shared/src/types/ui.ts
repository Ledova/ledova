import type { ReactNode } from 'react';
import type { ClassCertificateSource } from '../hooks/useClassCertificate';
import type { FieldCheck } from '../hooks/useErrorSummary';
import type { useCompanySelection } from '../hooks/useCompanySelection';
import type { OrderSubmissionOwner, OrderSubmissionSession } from '../hooks/useSubmissionOwner';
import type { RegisterSteps } from '../utils/register-commands';
import type {
  ClassRightsAttributes,
  Company,
  CompanyAuthorityRequest,
  CompanyCapability,
  CompanyListItem,
  CompanyShareTokenListItem,
  CompanyTeamAppointment,
  OwnCompanyAppointment,
  RegisterAllotmentDecisionPreview,
  RegisterEntry,
  RegisterAward,
  RegisterGrant,
  RegisterGrantDecisionPreview,
  RegisterImport,
  RegisterTransferMembers,
  TokenHoldersResponse,
  UserProfile,
} from './domain';

export interface ReviewData {
  userProfile: UserProfile | null;
}

export interface CompanyFormData {
  name: string;
  tradingName: string;
  companyType: string;
  acn: string;
  abn: string;
}

export interface PasswordValidation {
  isValid: boolean;
  lengthValid: boolean;
  notNumeric: boolean;
}

export type RecordSummaryProps = {
  name: string;
  figure?: string;
  facts: string;
  amount?: string;
  status?: { tone: 'waiting' | 'moving' | 'done' | 'closed'; label: string };
  children: ReactNode;
};

export type AppointmentRecordProps = {
  appointment: OwnCompanyAppointment | CompanyTeamAppointment;
  companyName: string;
  disabled: boolean;
  onRevoke: () => void;
  teamRecord?: boolean;
};

export type ShowMoreProps = {
  show: string;
  hide: string;
  defaultOpen?: boolean;
  children: ReactNode;
};

export type AuthorityRequestRecordProps = {
  request: CompanyAuthorityRequest;
  blocked: boolean;
  opening: boolean;
  action?: 'withdraw' | 'admit' | 'revoke';
  onDownload: () => void;
  onWithdraw: () => Promise<unknown>;
  onAdmit: () => void;
  onRevoke: () => Promise<unknown>;
};

export type GrantReviewProps = {
  preview: RegisterGrantDecisionPreview;
  proposal: Pick<RegisterGrant, 'authorityReference' | 'reason'>;
  classLabel: string;
  documents: ReactNode;
  showOwnership?: boolean;
  approving?: boolean;
};

export type AllotmentReviewProps = {
  preview: RegisterAllotmentDecisionPreview;
  documents: ReactNode;
  showOwnership?: boolean;
};

export type MemberRowProps = {
  name: string;
  shares: string;
  address?: string;
  facts: ReactNode;
  children?: ReactNode;
};

export type ChoicesProps<T extends string> = {
  legend: string;
  options: readonly (readonly [T, string])[];
  value: T | '';
  onChange: (value: T) => void;
  disabled?: boolean;
};

export type FormStepsProps = {
  label: string;
  steps: readonly { id: string; label: string }[];
  current: string;
  onSelect?: (id: string) => void;
  reachable?: (id: string) => boolean;
};

export type AuthorityRequestFormProps = {
  company: CompanyListItem;
  disabled: boolean;
  guard: () => void;
  onSuccess: (request: CompanyAuthorityRequest) => void;
  onCancel: () => void;
};

export type AwardRecordProps = {
  owner: OrderSubmissionOwner;
  award: RegisterAward;
  grants: RegisterGrant[];
  appointment?: OwnCompanyAppointment;
  guard: () => void;
  blocked: boolean;
  onSettled: () => Promise<unknown>;
  visible: boolean;
  onHeldChange: (held: boolean) => void;
  onEditingChange: (editing: boolean) => void;
};

export type InspectionCopyHistoryProps = {
  owner: OrderSubmissionOwner;
  token: string;
  guard: () => void;
  enabled: boolean;
};

export type CompanyPackHistoryProps = {
  owner: OrderSubmissionOwner;
  company: string;
  guard: () => void;
  enabled: boolean;
};

export type StructuredRightsFieldsProps = {
  attributes: ClassRightsAttributes;
  onChange: (attributes: ClassRightsAttributes) => void;
  disabled: boolean;
  field: (key: string) => FieldCheck;
};

export type ClassCertificateProps = ClassCertificateSource & { sourceKey: string };
export type ClassCertificateFormProps = ClassCertificateSource & { close: () => void };
export type DeleteCompanyProps = {
  company: Company;
  data: ReturnType<typeof useCompanySelection>;
  onClose: () => void;
};

export type TeamFormProps = {
  disabled: boolean;
  guard: () => void;
  onRecorded: () => void;
  onBusy: (value: boolean) => void;
  onCancel: () => void;
};

export type TeamInvitationFormProps = TeamFormProps & {
  source: OwnCompanyAppointment;
  available: CompanyCapability[];
};
export type OwnerProps = { owner: OrderSubmissionOwner; currentOwner: () => OrderSubmissionOwner | null };

export type RegisterIssueSectionOptions = {
  owner: OrderSubmissionOwner;
  company: string;
  register: TokenHoldersResponse;
  guard: () => void;
  accountGuard?: () => void;
  sourceReady?: boolean;
  visible?: boolean;
  onHeldChange?: (token: string, held: boolean) => void;
  open: boolean;
  draft: 'open' | 'paused' | 'closed';
  onClosed: (recorded?: boolean) => void;
  session?: OrderSubmissionSession;
};
export type RegisterSetupRetained = {
  listed: CompanyShareTokenListItem;
  register: TokenHoldersResponse;
  steps: RegisterSteps;
  correction?: RegisterImport;
  saved?: RegisterImport;
  members: RegisterTransferMembers;
};
export type CertificateClass = Pick<CompanyShareTokenListItem, 'uuid' | 'name' | 'symbol'>;
export type CompanyCertificateSource = {
  owner: OrderSubmissionOwner;
  register: TokenHoldersResponse;
  entries: RegisterEntry[];
  guard: () => void;
  sourceReady: boolean;
  readReady: boolean;
  more: { hasMore: boolean; failed: boolean; loading: boolean; onLoad: () => unknown };
};

export type ReadQuery = {
  isError: boolean;
  isSuccess: boolean;
  isFetching: boolean;
  fetchStatus: string;
  refetch: () => unknown;
};
export type RegisterIssueSectionProps = {
  owner: OrderSubmissionOwner;
  company: string;
  register: TokenHoldersResponse;
  guard: () => void;
  sourceReady?: boolean;
  member: string;
  onMemberChange: (member: string) => void;
  focusRecord?: { key: string; uuid: string };
  open: boolean;
  draft: 'open' | 'paused' | 'closed';
  onClosed: (recorded?: boolean) => void;
  onReviewChange: (uuid: string, open: boolean) => void;
};
