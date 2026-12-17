import type {
  RegisterGrant,
  RegisterGrantPreparation,
  RegisterGrantDecisionPreview,
  RegisterGrantDecideRequest,
} from '../types';
import { isIssueDecisionReceipt } from './register-commands';

export function isPreparedRegisterGrant(
  grant: RegisterGrant,
  request: RegisterGrantPreparation,
  expectedTermsFingerprint?: string,
) {
  return (
    grant.uuid === request.operationId &&
    grant.preparingAppointment === request.appointment &&
    grant.token === request.tokenId &&
    (grant.award ?? null) === (request.award ?? null) &&
    grant.member === request.member &&
    grant.newMember === request.newMember &&
    !!grant.name.trim() &&
    !!grant.residentialAddress.trim() &&
    (!(request.newMember || request.name) || grant.name === request.name) &&
    (!(request.newMember || request.residentialAddress) || grant.residentialAddress === request.residentialAddress) &&
    grant.shares === request.shares &&
    grant.companyEventOn === request.companyEventOn &&
    grant.termsOn === request.termsOn &&
    grant.approvingDirector === request.approvingDirector &&
    grant.terms === request.terms &&
    grant.authorityReference === request.authorityReference &&
    grant.reason === request.reason &&
    grant.authorityEvidence === request.authorityEvidence &&
    grant.termsEvidence === request.termsEvidence &&
    (expectedTermsFingerprint === undefined ||
      (typeof expectedTermsFingerprint === 'string' &&
        /^[0-9a-f]{64}$/.test(expectedTermsFingerprint) &&
        grant.termsFingerprint === expectedTermsFingerprint)) &&
    grant.acceptanceRequired === request.acceptanceRequired &&
    grant.acceptanceEvidence === (request.acceptanceEvidence ?? null) &&
    grant.providedBy === 'company' &&
    (grant.status !== 'applied' || (!!grant.registerEntry && grant.effectiveOn === request.companyEventOn))
  );
}

export function isRegisterGrantDecisionReceipt(
  grant: RegisterGrant,
  uuid: string,
  request: RegisterGrantDecideRequest,
  preview?: RegisterGrantDecisionPreview,
) {
  return (
    isIssueDecisionReceipt(grant, uuid, request, preview) &&
    (!preview ||
      ((grant.award ?? null) === (preview.award ?? null) &&
        grant.member === preview.member &&
        grant.newMember === preview.newMember &&
        grant.name === preview.name &&
        grant.residentialAddress === preview.residentialAddress &&
        grant.shares === preview.shares &&
        grant.termsOn === preview.termsOn &&
        grant.terms === preview.terms &&
        grant.approvingDirector === preview.approvingDirector &&
        grant.acceptanceRequired === preview.acceptanceRequired &&
        grant.companyEventOn === preview.companyEventOn)) &&
    ((!request.completeIssue && request.kind !== 'apply') ||
      (!!grant.registerEntry && !!grant.companyEventOn && grant.effectiveOn === grant.companyEventOn))
  );
}

export function grantStageSummary({ stage }: Pick<RegisterGrant, 'stage'>) {
  if (stage === 'applied')
    return 'These shares are issued ownership. An employee award and its vesting records remain separate.';
  if (stage === 'approved') return 'Next: record the approved issue. Approval has not changed ownership.';
  if (stage === 'rejected') return 'This rejected instruction issued no shares.';
  return 'Ready for approval. No shares issued.';
}
