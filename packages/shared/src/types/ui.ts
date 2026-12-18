import type { ReactNode } from 'react';
import type {
  CompanyAuthorityRequest,
  CompanyListItem,
  CompanyTeamAppointment,
  OwnCompanyAppointment,
  RegisterAllotmentDecisionPreview,
  RegisterGrant,
  RegisterGrantDecisionPreview,
  UserProfile,
} from './domain';

export interface ReviewData {
  userProfile: UserProfile | null;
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
