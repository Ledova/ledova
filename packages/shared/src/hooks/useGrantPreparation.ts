import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  REGISTER_GRANT_COPY as COPY,
  REGISTER_GRANT_STEPS as STEPS,
  REGISTER_GRANT_UNMET_COPY,
} from '../constants/business/register-grants';
import { uploadRegisterEvidence } from '../services/register-commands';
import { getRegisterGrants, prepareRegisterGrant } from '../services/register-grants';
import type {
  OwnCompanyAppointment,
  RegisterAward,
  RegisterEvidence,
  RegisterDocumentFile,
  RegisterGrantPreparation,
  RegisterTransferMember,
} from '../types';
import { isCalendarDate, utcToday } from '../utils/date';
import { apiErrorSentence, createUserFriendlyError, failureStatus, refusalSentence } from '../utils/errors';
import { readEveryPage } from '../utils/pagination';
import { NEW_PERSON_PROBLEMS, personRequest, type Person } from '../utils/people';
import { isRegisterEvidenceReceipt } from '../utils/register-commands';
import { isPreparedRegisterGrant } from '../utils/register-grants';
import { useApiClient } from './useApiClient';
import { hasProblems, useErrorSummary, type Problems } from './useErrorSummary';
import { grantsKey } from './useRegisterGrants';
import type { OrderSubmissionOwner, OrderSubmissionSession } from './useSubmissionOwner';

export type GrantDocumentKind = 'authority' | 'terms' | 'acceptance';

type Uploaded = { file: RegisterDocumentFile; appointment: string; key: string; receipt: RegisterEvidence | null };

const FAILED = 'The grant preparation response could not be confirmed. Retry with the same details.';

export type GrantPreparationOptions = {
  owner: OrderSubmissionOwner;
  guard: () => void;
  company: string;
  token: string;
  people: Person[];
  member: string;
  appointment: OwnCompanyAppointment;
  blocked: boolean;
  onRefused: () => void;
  onRecorded: (uuid: string) => void;
  award?: RegisterAward;
  awardMember?: RegisterTransferMember | null;
  visible?: boolean;
  onHeldChange?: (held: boolean) => void;
  canPrepare?: boolean;
  newKey: () => string;
  session?: OrderSubmissionSession;
};

export function useGrantPreparation({
  owner,
  guard,
  company,
  token,
  people,
  member,
  appointment,
  blocked,
  onRefused,
  onRecorded,
  award,
  awardMember,
  visible = true,
  onHeldChange,
  canPrepare = true,
  newKey,
  session,
}: GrantPreparationOptions) {
  const apiClient = useApiClient();
  const client = useQueryClient();
  const today = utcToday();
  const [newMemberId] = useState(newKey);
  const [stepIndex, setStepIndex] = useState(0);
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [shares, setShares] = useState('');
  const [companyEventOn, setCompanyEventOn] = useState('');
  const [termsOn, setTermsOn] = useState(today);
  const [approvingDirector, setApprovingDirector] = useState('');
  const [terms, setTerms] = useState('');
  const [authorityReference, setAuthorityReference] = useState('');
  const [reason, setReason] = useState('');
  const [acceptanceRequired, setAcceptanceRequired] = useState(false);
  const [files, setFiles] = useState<Partial<Record<GrantDocumentKind, RegisterDocumentFile>>>({});
  const [busy, setBusy] = useState(false);
  const [held, setHeld] = useState(false);
  const [error, setError] = useState('');
  const mounted = useRef(true);
  const unavailable = useRef(blocked || !visible);
  useLayoutEffect(() => {
    unavailable.current = blocked || !visible;
  }, [blocked, visible]);
  const pending = useRef(false);
  const uploads = useRef<Partial<Record<GrantDocumentKind, Uploaded>>>({});
  const operation = useRef<{
    request: RegisterGrantPreparation;
    agreementFingerprint?: string;
    confirmed: boolean;
    uncertain: boolean;
  } | null>(null);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const check = () => {
    guard();
    if (unavailable.current)
      throw createUserFriendlyError('Refresh company access and register records before continuing.');
    if (!mounted.current) throw createUserFriendlyError('This grant form is closed. Reopen it before continuing.');
  };
  const config = () => ({ ...session?.requestConfig(), ledovaSubmissionGuard: check });
  const documentKinds: GrantDocumentKind[] = [
    'authority',
    ...(!award ? ['terms' as const] : []),
    ...(acceptanceRequired ? ['acceptance' as const] : []),
  ];
  const newRecipient = !award && member === 'new';
  const person = people.find((row) => row.member === member && row.particularsRetained);
  const recipientName = award ? (awardMember?.name ?? award.recipientName) : newRecipient ? name.trim() : person?.name;
  const recipientAddress = award
    ? (awardMember?.residentialAddress ?? award.recipientResidentialAddress)
    : address.trim();
  const retainedDate = award?.termsOn ?? termsOn;
  const retainedSummary = award?.terms ?? terms.trim();
  const invalidDate = (date: string) => !isCalendarDate(date) || date > today;
  const problems: Problems<
    | 'member'
    | 'name'
    | 'address'
    | 'shares'
    | 'companyEventOn'
    | 'termsOn'
    | 'terms'
    | 'director'
    | 'reference'
    | 'reason'
    | `${GrantDocumentKind}Document`
  > = {
    member: !award && !newRecipient && !person && 'Choose an available company person.',
    name: newRecipient && !recipientName && NEW_PERSON_PROBLEMS.NAME,
    address: newRecipient && !recipientAddress && NEW_PERSON_PROBLEMS.ADDRESS,
    shares: !/^[1-9]\d*$/.test(shares)
      ? 'Enter a positive whole number of shares.'
      : !!award &&
        BigInt(shares) > BigInt(award.availableShares) &&
        'The grant quantity must fit the award’s vested and not yet issued shares.',
    companyEventOn: invalidDate(companyEventOn) && 'Enter the company issue date no later than today (UTC).',
    termsOn: invalidDate(retainedDate) && 'Enter a terms date no later than today (UTC).',
    terms: !retainedSummary && 'Give the non-paid terms.',
    director: !approvingDirector.trim() && 'Name the approving director.',
    reference: !authorityReference.trim() && 'Give the authority reference.',
    reason: !reason.trim() && 'Give the reason.',
    authorityDocument: documentKinds.includes('authority') && !files.authority && 'Choose the authority document.',
    termsDocument: documentKinds.includes('terms') && !files.terms && 'Choose the terms document.',
    acceptanceDocument: documentKinds.includes('acceptance') && !files.acceptance && 'Choose the acceptance document.',
  };
  const upload = async (kind: GrantDocumentKind) => {
    const file = files[kind]!;
    const previous = uploads.current[kind];
    const same = previous?.file === file && previous.appointment === appointment.uuid;
    if (same && previous.receipt) return previous.receipt;
    const key = same ? previous.key : newKey();
    uploads.current[kind] = { file, appointment: appointment.uuid, key, receipt: null };
    const request = {
      companyId: company,
      appointment: appointment.uuid,
      kind: kind === 'authority' ? ('authority' as const) : ('supporting' as const),
      idempotencyKey: key,
    };
    check();
    const { data } = await uploadRegisterEvidence(apiClient, { ...request, file }, config()).catch((failure) => {
      if (failureStatus(failure) === 409) delete uploads.current[kind];
      throw failure;
    });
    check();
    if (!isRegisterEvidenceReceipt(data, request, file.size)) {
      delete uploads.current[kind];
      throw createUserFriendlyError('The uploaded document could not be confirmed. Upload it again.');
    }
    uploads.current[kind] = { file, appointment: appointment.uuid, key, receipt: data };
    return data;
  };
  const lookup = async (request: RegisterGrantPreparation, agreementFingerprint?: string) => {
    const rows = await readEveryPage(async (page) => {
      check();
      const response = await getRegisterGrants(apiClient, { token, page }, config());
      check();
      return response;
    });
    if (rows.some((row) => row.company !== company || row.token !== token))
      throw createUserFriendlyError('The grants did not identify this company and share class.');
    const original = rows.find((row) => row.uuid === request.operationId);
    if (original && !isPreparedRegisterGrant(original, request, agreementFingerprint))
      throw createUserFriendlyError(COPY.PREPARATION_RECEIPT_FAILED);
    return original;
  };
  const submit = async () => {
    if (pending.current || busy || blocked || (!operation.current && hasProblems(problems))) return;
    pending.current = true;
    setBusy(true);
    onHeldChange?.(true);
    setError('');
    try {
      check();
      let command = operation.current;
      if (!command) {
        if (!canPrepare) throw createUserFriendlyError('Current preparation authority is required to prepare a grant.');
        const agreement = award ? { evidence: award.agreementEvidence, fingerprint: award.agreementFingerprint } : null;
        if (
          agreement &&
          (typeof agreement.evidence !== 'string' ||
            !agreement.evidence.trim() ||
            typeof agreement.fingerprint !== 'string' ||
            !/^[0-9a-f]{64}$/.test(agreement.fingerprint))
        )
          throw createUserFriendlyError('The retained award agreement could not be confirmed. Refresh the award.');
        const authority = await upload('authority');
        const termsEvidence = agreement ? agreement.evidence : (await upload('terms')).uuid;
        const acceptance = acceptanceRequired ? await upload('acceptance') : null;
        const request: RegisterGrantPreparation = {
          operationId: newKey(),
          appointment: appointment.uuid,
          tokenId: token,
          ...(award
            ? { member: award.member, newMember: false }
            : personRequest(member, people, newMemberId, name, address)),
          ...(award ? { award: award.uuid } : {}),
          shares,
          companyEventOn,
          termsOn: retainedDate,
          terms: retainedSummary,
          approvingDirector: approvingDirector.trim(),
          authorityReference: authorityReference.trim(),
          reason: reason.trim(),
          authorityEvidence: authority.uuid,
          termsEvidence,
          acceptanceRequired,
          acceptanceEvidence: acceptance?.uuid ?? null,
        };
        command = { request, agreementFingerprint: agreement?.fingerprint, confirmed: false, uncertain: false };
        operation.current = command;
        setHeld(true);
      }
      let absent = false;
      if (command.uncertain && !command.confirmed) {
        command.confirmed = !!(await lookup(command.request, command.agreementFingerprint));
        absent = !command.confirmed;
      }
      if (!command.confirmed) {
        try {
          check();
          const { data } = await prepareRegisterGrant(apiClient, command.request, config());
          check();
          if (!isPreparedRegisterGrant(data, command.request, command.agreementFingerprint))
            throw createUserFriendlyError(COPY.PREPARATION_RECEIPT_FAILED);
          command.confirmed = true;
        } catch (failure) {
          const status = failureStatus(failure);
          if (!absent || !status || status < 400 || status >= 500) throw failure;
          command.confirmed = !!(await lookup(command.request, command.agreementFingerprint));
          if (!command.confirmed) {
            operation.current = null;
            setHeld(false);
            setError(
              'The original grant was not recorded and the request was refused. Close this form and start again with current company authority.',
            );
            return;
          }
        }
      }
      await client.invalidateQueries({ queryKey: grantsKey(owner, token) });
      check();
      operation.current = null;
      setHeld(false);
      onHeldChange?.(false);
      onRecorded(command.request.operationId);
    } catch (failure) {
      const status = failureStatus(failure);
      if (operation.current && !operation.current.confirmed) {
        if (!status || status >= 500) operation.current.uncertain = true;
        else if (!operation.current.uncertain) {
          operation.current = null;
          setHeld(false);
        }
      }
      try {
        check();
      } catch {
        return;
      }
      setError(refusalSentence(failure, REGISTER_GRANT_UNMET_COPY) ?? apiErrorSentence(failure, FAILED, FAILED));
      if (status === 400 || status === 404 || status === 409) onRefused();
    } finally {
      pending.current = false;
      if (mounted.current) {
        setBusy(false);
        onHeldChange?.(!!operation.current);
      }
    }
  };
  const checks = useErrorSummary(problems);
  const step = STEPS[stepIndex]!;
  const back = () => {
    if (busy || blocked || held || stepIndex === 0) return;
    checks.reset();
    setStepIndex(stepIndex - 1);
  };
  const advance = () => {
    if (busy || blocked || (!held && !canPrepare)) return;
    if (held) return void submit();
    if (step.id !== 'review') {
      if (checks.check(step.fields)) setStepIndex(stepIndex + 1);
      return;
    }
    const invalid = STEPS.findIndex((item) => item.fields.some((key) => problems[key]));
    if (invalid >= 0) {
      setStepIndex(invalid);
      checks.check(STEPS[invalid]!.fields);
    } else void submit();
  };
  if (!visible) return null;
  return {
    today,
    member,
    name,
    setName,
    address,
    setAddress,
    shares,
    setShares,
    companyEventOn,
    setCompanyEventOn,
    setTermsOn,
    approvingDirector,
    setApprovingDirector,
    terms,
    setTerms,
    authorityReference,
    setAuthorityReference,
    reason,
    setReason,
    acceptanceRequired,
    setAcceptanceRequired,
    files,
    setFiles,
    busy,
    held,
    error,
    documentKinds,
    recipientName,
    recipientAddress,
    retainedDate,
    retainedSummary,
    checks,
    step: step.id,
    back,
    advance,
  } as const;
}
