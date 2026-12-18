import type { ReactNode } from 'react';
import type { CompanyTeamAppointment, OwnCompanyAppointment, UserProfile } from './domain';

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
