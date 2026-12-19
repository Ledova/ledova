import type {
  OwnCompanyAppointment,
  RegisterAward,
  RegisterAwardPreparation,
  RegisterAwardVesting,
  RegisterAwardVestingPreparation,
  RegisterAwardEnd,
  RegisterAwardEndPreparation,
  RegisterAwardVestingReversal,
  RegisterAwardVestingReversalPreparation,
  RegisterGrant,
  RegisterGrantPreparation,
  TokenHoldersResponse,
} from '../../src';

export const APPOINTMENT: OwnCompanyAppointment = {
  signupTerms: null,
  uuid: 'appointment-a',
  company: 'company-a',
  companyName: 'Synthetic Company',
  companyStatus: 'active',
  companyStatusDisplay: 'Active',
  capabilities: ['admin'],
  delegatableCapabilities: [],
  status: 'active',
  isEffective: true,
  revocationBlockedReason: null,
  expiresAt: null,
  revokedAt: null,
  createdAt: '2026-10-07T00:00:00Z',
  source: 'invitation',
  declarationText: null,
  declarationVersion: null,
};

export const AWARD_REQUEST: RegisterAwardPreparation = {
  operationId: 'award-a',
  appointment: APPOINTMENT.uuid,
  tokenId: 'ordinary',
  member: 'promised-member',
  newMember: true,
  name: 'Synthetic Recipient',
  residentialAddress: '1 Synthetic Street, Sydney NSW 2000',
  shares: '100',
  termsOn: '2020-01-01',
  terms: 'Non-paid agreement',
  schedule: 'The company separately confirms each vesting event',
  agreementEvidence: 'agreement-a',
};

export function awardFrom(body: RegisterAwardPreparation): RegisterAward {
  return {
    uuid: body.operationId,
    company: APPOINTMENT.company,
    token: body.tokenId,
    member: body.member,
    newMember: body.newMember,
    name: body.name || 'Retained Recipient',
    residentialAddress: body.residentialAddress || AWARD_REQUEST.residentialAddress!,
    shares: body.shares,
    termsOn: body.termsOn,
    terms: body.terms,
    schedule: body.schedule,
    agreementEvidence: body.agreementEvidence,
    agreementFingerprint: 'a'.repeat(64),
    agreementSnapshot: {},
    preparingAppointment: body.appointment,
    preparedByName: 'Synthetic Preparer',
    submittedBy: 1,
    providedBy: 'company',
    createdAt: '2026-10-07T00:00:00Z',
    vestedShares: '0',
    issuedShares: '0',
    availableShares: '0',
    endedUnvestedShares: '0',
    endedVestedShares: '0',
    unvestedRemainingShares: body.shares,
    remainingUnissuedShares: body.shares,
    recipientName: body.name || 'Retained Recipient',
    recipientResidentialAddress: body.residentialAddress || AWARD_REQUEST.residentialAddress!,
  };
}

export function grantFrom(body: RegisterGrantPreparation, overrides: Partial<RegisterGrant> = {}): RegisterGrant {
  const { operationId, appointment, tokenId, award, acceptanceEvidence, name, residentialAddress, ...fields } = body;
  return {
    ...fields,
    uuid: operationId,
    company: APPOINTMENT.company,
    token: tokenId,
    award: award ?? null,
    name: name || 'Retained Recipient',
    residentialAddress: residentialAddress || AWARD_REQUEST.residentialAddress!,
    acceptanceEvidence: acceptanceEvidence ?? null,
    acceptanceFingerprint: '',
    acceptanceSnapshot: {},
    termsFingerprint: 'a'.repeat(64),
    termsSnapshot: {},
    evidenceFingerprint: 'a'.repeat(64),
    evidenceSnapshot: {},
    preparingAppointment: appointment,
    preparedByName: 'Synthetic Preparer',
    submittedBy: 1,
    providedBy: 'company',
    status: 'submitted',
    stage: 'submitted',
    registerEntry: null,
    effectiveOn: null,
    reviewedBy: null,
    reviewedAt: null,
    rejectionReason: '',
    decisions: [],
    createdAt: '2026-10-07T00:00:00Z',
    ...overrides,
  };
}

export function endFrom(body: RegisterAwardEndPreparation): RegisterAwardEnd {
  return {
    uuid: body.operationId,
    company: APPOINTMENT.company,
    award: body.award,
    unvestedShares: body.unvestedShares,
    vestedShares: body.vestedShares,
    companyEventOn: body.companyEventOn,
    reason: body.reason,
    evidence: body.evidence,
    evidenceFingerprint: 'a'.repeat(64),
    evidenceSnapshot: {},
    preparingAppointment: body.appointment,
    preparedByName: 'Synthetic Preparer',
    submittedBy: 1,
    providedBy: 'company',
    createdAt: '2026-10-18T00:00:00Z',
  };
}

export function vestingReversalFrom(
  body: RegisterAwardVestingReversalPreparation,
  award: string = AWARD_REQUEST.operationId,
): RegisterAwardVestingReversal {
  return {
    uuid: body.operationId,
    company: APPOINTMENT.company,
    award,
    vesting: body.vesting,
    reversedShares: body.reversedShares,
    companyEventOn: body.companyEventOn,
    reason: body.reason,
    evidence: body.evidence,
    evidenceFingerprint: 'a'.repeat(64),
    evidenceSnapshot: {},
    preparingAppointment: body.appointment,
    preparedByName: 'Synthetic Preparer',
    submittedBy: 1,
    providedBy: 'company',
    createdAt: '2026-10-18T00:00:00Z',
  };
}

export function vestingFrom(body: RegisterAwardVestingPreparation): RegisterAwardVesting {
  return {
    uuid: body.operationId,
    company: APPOINTMENT.company,
    award: body.award,
    shares: body.shares,
    vestedOn: body.vestedOn,
    evidence: body.evidence,
    evidenceFingerprint: 'a'.repeat(64),
    evidenceSnapshot: {},
    preparingAppointment: body.appointment,
    preparedByName: 'Synthetic Preparer',
    submittedBy: 1,
    providedBy: 'company',
    createdAt: '2026-10-07T00:00:00Z',
  };
}

export const REGISTER: TokenHoldersResponse = {
  token: { uuid: 'ordinary', name: 'Ordinary shares', symbol: 'ORD' },
  issuedSupply: '0',
  initialized: true,
  totalHolders: 0,
  holders: [],
  formerMembers: [],
  formerMembersAsAt: null,
};
