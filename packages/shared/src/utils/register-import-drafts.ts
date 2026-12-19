import type {
  CompanyShareTokenListItem,
  RegisterDocumentFile,
  RegisterImport,
  RegisterImportAllotment,
  RegisterImportCurrentMemberRow,
  RegisterImportFormerRow,
  RegisterTransferMember,
  TokenHoldersResponse,
} from '../types';
import { isCalendarDate } from './date';
import { registerImportMoney, registerImportTotals } from './register-imports';
import type { DocumentDraft } from './register-member-documents';
import { wholeShares } from './share-quantities';

export type AllotmentDraft = Omit<
  RegisterImportAllotment,
  'shareReference' | 'certificateReference' | 'beneficiallyHeld'
> & {
  id: string;
  shareReference: string;
  certificateReference: string;
  beneficiallyHeld: boolean | null;
};

export type MemberDraft = {
  member: string;
  name: string;
  residentialAddress: string;
  shares: string;
  enteredOn: string;
  allotments: AllotmentDraft[];
  documents: DocumentDraft[];
  identityChoice?: RegisterImportCurrentMemberRow['identityChoice'];
};

type FormerDraft = { id: string; name: string; residentialAddress: string; shares: string; ceasedOn: string };

export type PreparationDraft = {
  registerFile: RegisterDocumentFile | null;
  asicFile: RegisterDocumentFile | null;
  registerEvidence?: string;
  asicEvidence?: string;
  earlierCopiesNotReused?: boolean;
  asAt: string;
  reference: string;
  reason: string;
  members: MemberDraft[];
  former: FormerDraft[];
  statedTotal: string;
  statedCount: string;
};

const randomKey = () => crypto.randomUUID();

export function memberStarted(row: MemberDraft) {
  return !!(
    row.name ||
    row.residentialAddress ||
    row.enteredOn ||
    row.shares ||
    row.identityChoice ||
    row.documents.some((document) => document.file || document.evidence) ||
    row.allotments.some(
      (allotment) =>
        allotment.allottedOn ||
        allotment.shares ||
        allotment.amountPaid ||
        allotment.amountUnpaid ||
        allotment.shareReference ||
        allotment.certificateReference ||
        allotment.beneficiallyHeld !== null,
    )
  );
}

function positiveShares(value: string) {
  const shares = wholeShares(value.trim());
  return shares !== null && shares > 0n && shares < 2n ** 256n ? shares.toString() : null;
}

export function openingSharesError(value: string) {
  return value.trim() && positiveShares(value) === null ? 'Enter a positive whole number of shares.' : null;
}

export function allotmentProblems(allotment: AllotmentDraft, asAt: string) {
  const problems: string[] = [];
  if (!isCalendarDate(allotment.allottedOn) || allotment.allottedOn > asAt || positiveShares(allotment.shares) === null)
    problems.push('Enter shares and an allotment date no later than the record date.');
  if (
    registerImportMoney(allotment.amountPaid.trim() || '0') === null ||
    registerImportMoney(allotment.amountUnpaid.trim() || '0') === null
  )
    problems.push('Enter valid paid and unpaid amounts.');
  return problems;
}

export function blankAllotment(newKey: () => string = randomKey): AllotmentDraft {
  return {
    id: newKey(),
    allottedOn: '',
    shares: '',
    shareReference: '',
    certificateReference: '',
    amountPaid: '0.00',
    amountUnpaid: '0.00',
    fullyPaid: true,
    beneficiallyHeld: null,
  };
}

export function blankMember(newKey: () => string = randomKey): MemberDraft {
  return {
    member: newKey(),
    name: '',
    residentialAddress: '',
    shares: '',
    enteredOn: '',
    allotments: [],
    documents: [],
  };
}

export function editedRows(members: MemberDraft[], index: number, original?: MemberDraft | null) {
  return original ? members.map((row, at) => (at === index ? original : row)) : members.filter((_, at) => at !== index);
}

export function addedMemberDraft(
  members: MemberDraft[],
  companyMembers: RegisterTransferMember[],
  newKey: () => string = randomKey,
) {
  const blank = members.find((row) => !memberStarted(row));
  const row = {
    ...(blank ?? blankMember(newKey)),
    ...(companyMembers.length === 0 ? { identityChoice: 'new' as const } : {}),
  };
  return {
    row,
    apply: (current: PreparationDraft) => ({
      ...current,
      members: blank ? current.members.map((member) => (member === blank ? row : member)) : [...current.members, row],
    }),
  };
}

export function openingMemberDraft(
  people: RegisterTransferMember[],
  member?: string,
  newKey: () => string = randomKey,
): MemberDraft {
  const row = blankMember(newKey);
  if (!member) {
    if (!people.length) row.identityChoice = 'new';
    return row;
  }
  const selected = people.find((person) => person.member === member);
  return {
    ...row,
    member,
    identityChoice: selected?.onRegister === false ? 'award' : 'existing',
    name: selected?.name ?? '',
    residentialAddress: selected?.residentialAddress ?? '',
  };
}

export function initialMembers(
  register: TokenHoldersResponse,
  correction?: RegisterImport,
  newKey: () => string = randomKey,
): MemberDraft[] {
  if (correction)
    return correction.members.map((row) => ({
      member: row.member,
      identityChoice: correction.status === 'applied' ? 'existing' : row.identityChoice,
      name: row.name,
      residentialAddress: row.residentialAddress,
      shares: row.shares,
      enteredOn: row.enteredOn,
      documents: (row.documents ?? [])
        .filter((document) => document.attached !== false)
        .map(({ evidence, category, snapshot }) => ({ id: newKey(), evidence, category, snapshot, file: null })),
      allotments: row.allotments?.length
        ? row.allotments.map((allotment) => ({
            ...allotment,
            id: newKey(),
            shareReference: allotment.shareReference ?? '',
            certificateReference: allotment.certificateReference ?? '',
          }))
        : [],
    }));
  if (!register.initialized) return [blankMember(newKey)];
  return register.holders.map((holder) => ({
    member: holder.member,
    name: holder.name ?? '',
    residentialAddress: '',
    documents: [],
    shares: holder.balance,
    enteredOn: holder.enteredOn,
    allotments: [],
  }));
}

export function memberRows(members: MemberDraft[]): RegisterImportCurrentMemberRow[] {
  return members.map((row) => ({
    member: row.member,
    ...(row.identityChoice ? { identityChoice: row.identityChoice } : {}),
    name: row.name.trim(),
    residentialAddress: row.residentialAddress.trim(),
    shares: positiveShares(row.shares) ?? row.shares.trim(),
    enteredOn: row.enteredOn,
    ...(row.documents.some((document) => document.evidence)
      ? {
          documents: row.documents
            .filter((document) => document.evidence)
            .map(({ evidence, category }) => ({ evidence: evidence!, category })),
        }
      : {}),
    allotments: row.allotments.map((allotment) => {
      return {
        allottedOn: allotment.allottedOn,
        fullyPaid: registerImportMoney(allotment.amountUnpaid.trim() || '0') === '0.00',
        beneficiallyHeld: allotment.beneficiallyHeld,
        shares: positiveShares(allotment.shares) ?? allotment.shares.trim(),
        amountPaid: registerImportMoney(allotment.amountPaid.trim() || '0') ?? allotment.amountPaid.trim(),
        amountUnpaid: registerImportMoney(allotment.amountUnpaid.trim() || '0') ?? allotment.amountUnpaid.trim(),
        shareReference: allotment.shareReference.trim() || null,
        certificateReference: allotment.certificateReference.trim() || null,
      };
    }),
  }));
}

export function canOpenEmptyRegister(register: TokenHoldersResponse, token: Pick<CompanyShareTokenListItem, 'uuid'>) {
  return (
    token.uuid === register.token.uuid &&
    register.initialized === false &&
    register.issuedSupply === null &&
    register.holders.length === 0 &&
    register.totalHolders === 0 &&
    register.formerMembers.length === 0
  );
}

type ClassDetails = { name: string; symbol: string; tokenType?: CompanyShareTokenListItem['tokenType'] };

export function sameClassDetails(left: ClassDetails, right: ClassDetails) {
  return left.name === right.name && left.symbol === right.symbol && left.tokenType === right.tokenType;
}

export function memberIdentityProblems(
  members: MemberDraft[],
  known: RegisterTransferMember[],
  preserveParticulars: boolean,
) {
  const problems: string[] = [];
  if (new Set(members.map((row) => row.member)).size !== members.length)
    problems.push('Each company shareholder can appear only once in this class. Combine their allotments in one row.');
  members.forEach((row, index) => {
    const member = known.find((candidate) => candidate.member === row.member);
    const recipient = member?.onRegister === false ? member : undefined;
    if (row.identityChoice === 'existing' && !member)
      problems.push(
        `Shareholder ${index + 1}: the existing company member is no longer available. Refresh before continuing.`,
      );
    if (row.identityChoice === 'award' && !member)
      problems.push(`Shareholder ${index + 1}: the company person is no longer available. Refresh before continuing.`);
    if (known.length && !member && row.identityChoice !== 'new')
      problems.push(
        `Shareholder ${index + 1}: choose an existing company shareholder or explicitly choose a new shareholder.`,
      );
    if (recipient && (row.name !== recipient.name || row.residentialAddress !== recipient.residentialAddress))
      problems.push(
        `Shareholder ${index + 1}: keep the company person’s recorded name and address when recording their first shares.`,
      );
    if (
      preserveParticulars &&
      member &&
      !recipient &&
      ((member.name && row.name !== member.name) ||
        (member.residentialAddress && row.residentialAddress !== member.residentialAddress))
    )
      problems.push(
        `Shareholder ${index + 1}: keep the existing company name and address. Correct company particulars from Register separately.`,
      );
  });
  return problems;
}

export function formerRows(former: FormerDraft[]): RegisterImportFormerRow[] {
  return former.map((row) => ({
    name: row.name.trim(),
    residentialAddress: row.residentialAddress.trim(),
    shares: positiveShares(row.shares) ?? row.shares.trim(),
    ceasedOn: row.ceasedOn,
  }));
}

export function statedFigures(draft: PreparationDraft) {
  const total = draft.statedTotal.trim() ? wholeShares(draft.statedTotal.trim()) : undefined;
  const count = draft.statedCount.trim()
    ? /^\d+$/.test(draft.statedCount.trim())
      ? Number(draft.statedCount.trim())
      : null
    : undefined;
  return total === null || count === null || (count !== undefined && !Number.isSafeInteger(count))
    ? null
    : { total: total?.toString(), count };
}

export function figuresDiffer(draft: PreparationDraft) {
  const stated = statedFigures(draft);
  const imported = registerImportTotals(draft.members);
  return stated?.total !== undefined && stated.total !== imported.total;
}

export function recordDetailProblems(draft: PreparationDraft, today: string) {
  const problems: string[] = [];
  if (!isCalendarDate(draft.asAt) || draft.asAt > today)
    problems.push('Enter a record date no later than today (UTC).');
  if (!draft.reference.trim()) problems.push('The record attribution is unavailable. Reload the setup and try again.');
  if (!draft.reason.trim()) problems.push('Give a reason for correcting the mirror.');
  return problems;
}

export function preparationProblems(draft: PreparationDraft, today: string, emptyOpeningAllowed = false) {
  const problems = recordDetailProblems(draft, today);
  const dated = (day: string) => isCalendarDate(day) && day <= draft.asAt;
  const incomplete = (row: { name: string; residentialAddress: string; shares: string }) =>
    !row.name.trim() || !row.residentialAddress.trim() || positiveShares(row.shares) === null;
  if (draft.members.length === 0 && (!emptyOpeningAllowed || draft.former.length > 0))
    problems.push('Add at least one current shareholder.');
  draft.members.forEach((row, index) => {
    const label = `Shareholder ${index + 1}`;
    if (incomplete(row) || !dated(row.enteredOn))
      problems.push(
        `${label}: enter a name, address, shares and original membership date no later than the record date.`,
      );
    row.allotments.forEach((allotment, at) => {
      const prefix = `${label}, allotment ${at + 1}`;
      problems.push(...allotmentProblems(allotment, draft.asAt).map((problem) => `${prefix}: ${problem}`));
    });
  });
  if (draft.former.some((row) => incomplete(row) || !dated(row.ceasedOn)))
    problems.push('Complete any former shareholder details copied from the source record.');
  if ((draft.statedTotal.trim() || draft.statedCount.trim()) && !draft.asicFile && !draft.asicEvidence)
    problems.push('Attach the optional ASIC extract when entering its comparison figures.');
  if (!statedFigures(draft)) problems.push('Enter valid whole-number comparison figures or leave them blank.');
  return problems;
}
