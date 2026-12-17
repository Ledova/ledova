import type { MemberInvitation, OwnCompanyAppointment } from '../../types';

export const PERSONAL_OWNERSHIP = {
  invitation: 'Member invitation',
  invitationTitle: 'Access to your records',
  viewRecords: 'View my records',
  profileNote:
    'Saving your name or address also updates every company register linked to your account. Leave a field blank to keep its current value on those registers.',
  basis: 'of your shares',
  companyBasis: 'of all shares',
  empty: 'You hold no issued shares.',
  privacy: 'Other shareholders’ records are private.',
  historyUnavailable: 'This class’s history could not be loaded.',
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
