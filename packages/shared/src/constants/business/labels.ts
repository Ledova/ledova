import type { MemberInvitation, OwnCompanyAppointment } from '../../types';

export const PERSONAL_OWNERSHIP = {
  basis: 'of your shares',
  companyBasis: 'of all shares',
  empty: 'You hold no issued shares.',
  privacy: 'Other shareholders’ records are private.',
  awardOnly: 'Certificates are for issued shares. View your employee awards on Dashboard.',
  note: 'Company totals are unavailable in this view.',
} as const;

export const MEMBER_INVITATION_STATUS_LABELS: Record<MemberInvitation['status'], string> = {
  pending: 'Pending',
  expired: 'Expired',
  unavailable: 'No longer available',
  accepted: 'Accepted',
  revoked: 'Revoked',
};

export const APPOINTMENT_STATUS_LABELS: Record<OwnCompanyAppointment['status'], string> = {
  active: 'Active',
  expired: 'Expired',
  revoked: 'Revoked',
};

export const APPOINTMENT_SOURCE_LABELS: Record<OwnCompanyAppointment['source'], string> = {
  initial: 'Initial self-declaration',
  invitation: 'Company invitation',
  legacy_owner: 'Legacy company owner',
};
