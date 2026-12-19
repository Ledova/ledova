import { REGISTER_IMPORT_SOURCE, REGISTER_SETUP_STEPS } from '../constants/business/register-imports';
import type { OwnCompanyAppointment, RegisterImport, TokenHoldersResponse } from '../types';
import { initialMembers, type MemberDraft, type PreparationDraft } from './register-import-drafts';

export type SetupPhase = (typeof REGISTER_SETUP_STEPS)[number]['id'];

export const SETUP_ORDER: readonly SetupPhase[] = REGISTER_SETUP_STEPS.map((step) => step.id);

type OpeningMembersOptions = {
  register?: TokenHoldersResponse;
  saved?: RegisterImport;
  correction?: RegisterImport;
  initialShareholder?: MemberDraft;
  addition?: MemberDraft;
  emptyOpeningAllowed?: boolean;
  newKey: () => string;
};

function openingMembers({
  register,
  saved,
  correction,
  initialShareholder,
  addition,
  emptyOpeningAllowed = false,
  newKey,
}: OpeningMembersOptions): MemberDraft[] {
  if (!register) return initialShareholder ? [initialShareholder] : [];
  const rows =
    !saved && !correction && (emptyOpeningAllowed || (addition && !register.initialized))
      ? []
      : initialMembers(register, saved ?? correction, newKey);
  return addition ? [...rows, addition] : rows;
}

type InitialPreparationDraftOptions = OpeningMembersOptions & {
  appointment?: OwnCompanyAppointment;
};

export function initialPreparationDraft(
  {
    register,
    appointment,
    saved,
    correction,
    initialShareholder,
    addition,
    emptyOpeningAllowed = false,
    newKey,
  }: InitialPreparationDraftOptions,
  today: string,
): PreparationDraft {
  const reuseSavedCopies = !!saved?.preparingAppointment && saved.preparingAppointment === appointment?.uuid;
  return {
    registerFile: null,
    asicFile: null,
    registerEvidence: reuseSavedCopies ? (saved?.registerEvidence ?? undefined) : undefined,
    asicEvidence: reuseSavedCopies ? (saved?.asicEvidence ?? undefined) : undefined,
    earlierCopiesNotReused: !reuseSavedCopies && !!(saved?.registerEvidence || saved?.asicEvidence),
    asAt: saved?.asAt ?? correction?.asAt ?? today,
    reference: saved?.sourceReference?.trim()
      ? saved.sourceReference
      : correction?.sourceReference?.trim()
        ? correction.sourceReference
        : REGISTER_IMPORT_SOURCE,
    reason: saved?.reason ?? (correction ? '' : 'Mirror the company’s existing share records.'),
    members: openingMembers({
      register,
      saved,
      correction,
      initialShareholder,
      addition,
      emptyOpeningAllowed,
      newKey,
    }),
    former: (saved ?? correction)?.formerMembers.map((row) => ({ ...row, id: newKey() })) ?? [],
    statedTotal: saved?.asicIssuedTotal ?? '',
    statedCount: saved?.asicMemberCount?.toString() ?? '',
  };
}

export function holderProblems(problems: readonly string[], index: number) {
  return problems.filter(
    (problem) =>
      problem.startsWith(`Shareholder ${index + 1}:`) ||
      problem.startsWith(`Shareholder ${index + 1},`) ||
      problem.startsWith('Each company'),
  );
}
