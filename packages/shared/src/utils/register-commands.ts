import type {
  CompanyCapability,
  CompanyTeamAppointment,
  OwnCompanyAppointment,
  RegisterAllotment,
  RegisterAllotmentDecideRequest,
  RegisterAllotmentDecisionPreview,
  RegisterGrant,
  RegisterGrantDecideRequest,
  RegisterGrantDecisionPreview,
  RegisterDecideRequest,
  RegisterDecisionKind,
  RegisterEvidence,
  RegisterEvidenceUpload,
  RegisterDecidedProposal,
} from '../types';
import { isSha256Hex } from './validation';

type RegisterStep = 'prepare' | RegisterDecisionKind;

export type RegisterSteps = Partial<Record<RegisterStep, OwnCompanyAppointment>>;

const STEP_CAPABILITY: Record<RegisterStep, CompanyCapability> = {
  prepare: 'prepare',
  approve: 'approve',
  apply: 'apply',
  reject: 'approve',
};

const REGISTER_READ_CAPABILITIES: readonly CompanyCapability[] = [
  'admin',
  'read_register',
  'prepare',
  'approve',
  'apply',
];

export function rowsOf<Row>(value: unknown, text: string[], optional: string[] = []): value is Row[] {
  return (
    Array.isArray(value) &&
    value.every((row: Record<string, unknown> | null) => {
      if (!row || typeof row !== 'object') return false;
      return (
        text.every((key) => typeof row[key] === 'string') &&
        optional.every((key) => row[key] === null || typeof row[key] === 'string')
      );
    })
  );
}

export function currentAppointment(appointment: OwnCompanyAppointment | CompanyTeamAppointment) {
  return (
    appointment.status === 'active' &&
    appointment.isEffective &&
    (!appointment.expiresAt || Date.parse(appointment.expiresAt) > Date.now())
  );
}

export function appointmentForRegisterStep(appointments: OwnCompanyAppointment[], company: string, step: RegisterStep) {
  return appointments
    .filter(
      (appointment) =>
        appointment.company === company &&
        currentAppointment(appointment) &&
        (appointment.capabilities.includes('admin') || appointment.capabilities.includes(STEP_CAPABILITY[step])),
    )
    .sort((left, right) => left.uuid.localeCompare(right.uuid))[0];
}

export function registerSteps(appointments: OwnCompanyAppointment[], company: string): RegisterSteps {
  return {
    prepare: appointmentForRegisterStep(appointments, company, 'prepare'),
    approve: appointmentForRegisterStep(appointments, company, 'approve'),
    apply: appointmentForRegisterStep(appointments, company, 'apply'),
    reject: appointmentForRegisterStep(appointments, company, 'reject'),
  };
}

export function registerFocusKey(focus: { key: string; uuid: string } | undefined, uuid: string, prepared: string) {
  return focus?.uuid === uuid ? focus.key : prepared === uuid ? prepared : undefined;
}

export function appointmentForParticularsEdit(appointments: OwnCompanyAppointment[], company: string) {
  return appointments
    .filter((appointment) =>
      (['prepare', 'approve', 'apply'] as const).every((step) =>
        appointmentForRegisterStep([appointment], company, step),
      ),
    )
    .sort((left, right) => left.uuid.localeCompare(right.uuid))[0];
}

type SubmissionCommand = { confirmed: boolean; uncertain: boolean };

export function settleFailedSubmission(operation: { current: SubmissionCommand | null }, status?: number) {
  const current = operation.current;
  if (!current || current.confirmed) return false;
  if (!status || status >= 500) current.uncertain = true;
  else if (!current.uncertain) operation.current = null;
  return !operation.current;
}

export function hasCurrentRegisterReadAuthority(appointments: OwnCompanyAppointment[], company: string) {
  return appointments.some(
    (appointment) =>
      appointment.company === company &&
      currentAppointment(appointment) &&
      !appointment.revokedAt &&
      REGISTER_READ_CAPABILITIES.some((capability) => appointment.capabilities.includes(capability)),
  );
}

export function isRegisterEvidenceReceipt(
  receipt: RegisterEvidence,
  request: Omit<RegisterEvidenceUpload, 'file'>,
  size: number,
) {
  return (
    receipt.company === request.companyId &&
    receipt.appointment === request.appointment &&
    receipt.kind === request.kind &&
    receipt.idempotencyKey === request.idempotencyKey &&
    receipt.fileSize === size &&
    receipt.providedBy === 'company' &&
    isSha256Hex(receipt.sha256)
  );
}

export function isRegisterDecisionReceipt(
  proposal: RegisterDecidedProposal,
  uuid: string,
  request: RegisterDecideRequest,
) {
  const decision = proposal.decisions.find((row) => row.idempotencyKey === request.idempotencyKey);
  if (
    proposal.uuid !== uuid ||
    !decision ||
    decision.kind !== request.kind ||
    decision.appointment !== request.appointment ||
    decision.digest !== request.previewDigest ||
    decision.reason !== (request.reason ?? '')
  )
    return false;
  if (request.kind === 'apply') return proposal.status === 'applied' && proposal.reviewedAt === decision.decidedAt;
  if (request.kind === 'reject')
    return (
      proposal.status === 'rejected' &&
      proposal.reviewedAt === decision.decidedAt &&
      proposal.rejectionReason === decision.reason
    );
  return proposal.status === 'submitted';
}

export function isIssueDecisionReceipt(
  issue: RegisterGrant | RegisterAllotment,
  uuid: string,
  request: RegisterGrantDecideRequest | RegisterAllotmentDecideRequest,
  preview?: RegisterGrantDecisionPreview | RegisterAllotmentDecisionPreview,
) {
  const completed = request.completeIssue === true;
  const decision = issue.decisions.find((row) => row.idempotencyKey === request.idempotencyKey);
  if (!completed && decision?.completeIssue) return false;
  if (
    completed &&
    (request.kind !== 'approve' ||
      preview?.completeIssue !== true ||
      preview.applyAppointment !== (request.applyAppointment ?? request.appointment) ||
      decision?.completeIssue !== true ||
      decision.approvalAppointment !== request.appointment)
  )
    return false;
  return isRegisterDecisionReceipt(
    issue,
    uuid,
    completed ? { ...request, kind: 'apply', appointment: request.applyAppointment ?? request.appointment } : request,
  );
}
