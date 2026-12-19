import { useRef, useState } from 'react';
import { useLatestRef } from './useLatestRef';
import { useMountedRef } from './useMountedRef';
import type { AxiosRequestConfig } from 'axios';
import { REGISTER_AWARD_UNMET_COPY } from '../constants/business/register-awards';
import { uploadRegisterEvidence } from '../services/register-commands';
import type { OwnCompanyAppointment, RegisterEvidence, RegisterEvidenceFile } from '../types';
import { apiErrorSentence, createUserFriendlyError, failureStatus, refusalSentence } from '../utils/errors';
import { isClientRefusal } from '../utils/errors';
import { isRegisterEvidenceReceipt, settleFailedSubmission } from '../utils/register-commands';
import { useApiClient } from './useApiClient';
import { hasProblems, type Problems } from './useErrorSummary';
import type { OrderSubmissionSession } from './useSubmissionOwner';

type SubmissionCommand = { confirmed: boolean; uncertain: boolean };

export async function lookupRecorded<T>(
  read: () => Promise<{ data: T }>,
  check: () => void,
  valid: (data: T) => boolean,
  message: string,
  validBeforeCheck = false,
) {
  try {
    check();
    const { data } = await read();
    const checked = validBeforeCheck ? valid(data) : null;
    check();
    if (checked === null ? !valid(data) : !checked) throw createUserFriendlyError(message);
    return true;
  } catch (cause) {
    check();
    if (failureStatus(cause) !== 404) throw cause;
    return false;
  }
}

export type AwardFormOptions = {
  appointment: OwnCompanyAppointment;
  guard: () => void;
  blocked: boolean;
  onRecorded: () => Promise<unknown>;
  onHeldChange?: (held: boolean) => void;
  visible?: boolean;
  canPrepare?: boolean;
  newKey: () => string;
  session?: OrderSubmissionSession;
};

type SubmissionHelpers = {
  check: () => void;
  beforeWrite: () => void;
  config: (current?: () => void) => AxiosRequestConfig;
  upload: (
    file: RegisterEvidenceFile,
    company: string,
    appointment: string,
    current?: () => void,
  ) => Promise<RegisterEvidence>;
};

export function useAwardSubmission<Command extends SubmissionCommand>({
  guard,
  blocked,
  visible = true,
  session,
  newKey,
  file,
  problems,
  onHeldChange,
  onRecorded,
  messages,
  ensureAuthority,
  clearUploadOnConflict = true,
  create,
  lookup,
  record,
}: {
  guard: () => void;
  blocked: boolean;
  visible?: boolean;
  session?: OrderSubmissionSession;
  newKey: () => string;
  file: RegisterEvidenceFile | null;
  problems: Problems<string>;
  onHeldChange?: (held: boolean) => void;
  onRecorded: () => Promise<unknown>;
  messages: {
    unavailable: string;
    closed?: string;
    upload: string;
    refused: string;
    failed: string;
  };
  ensureAuthority?: () => void;
  clearUploadOnConflict?: boolean;
  create: (helpers: SubmissionHelpers, file: RegisterEvidenceFile) => Promise<Command>;
  lookup: (command: Command, helpers: SubmissionHelpers) => Promise<boolean>;
  record: (command: Command, helpers: SubmissionHelpers) => Promise<void>;
}) {
  const apiClient = useApiClient();
  const [busy, setBusy] = useState(false);
  const [held, setHeld] = useState(false);
  const [error, setError] = useState('');
  const live = useMountedRef();
  const unavailable = useLatestRef(blocked || !visible, [blocked, visible]);
  const pending = useRef(false);
  const upload = useRef<{ file: RegisterEvidenceFile; key: string; receipt: RegisterEvidence | null } | null>(null);
  const operation = useRef<Command | null>(null);
  const check = () => {
    guard();
    if (unavailable.current) throw createUserFriendlyError(messages.unavailable);
    if (!live.current) throw createUserFriendlyError(messages.closed ?? messages.unavailable);
  };
  const beforeWrite = () => {
    check();
    ensureAuthority?.();
  };
  const config = (current: () => void = check): AxiosRequestConfig => ({
    ...session?.requestConfig(),
    ledovaSubmissionGuard: (phase) => {
      try {
        current();
      } catch (cause) {
        if (phase === 'request' && !operation.current?.uncertain) operation.current = null;
        throw cause;
      }
    },
  });
  const uploadEvidence = async (
    target: RegisterEvidenceFile,
    company: string,
    appointment: string,
    current: () => void = check,
  ) => {
    if (upload.current?.file !== target) upload.current = { file: target, key: newKey(), receipt: null };
    const request = {
      companyId: company,
      appointment,
      kind: 'supporting' as const,
      idempotencyKey: upload.current.key,
    };
    if (!upload.current.receipt) {
      const { data } = await uploadRegisterEvidence(apiClient, { ...request, file: target }, config(current));
      current();
      if (!isRegisterEvidenceReceipt(data, request, target.size)) {
        upload.current = null;
        throw createUserFriendlyError(messages.upload);
      }
      upload.current.receipt = data;
    }
    return upload.current.receipt;
  };
  const helpers: SubmissionHelpers = { check, beforeWrite, config, upload: uploadEvidence };
  const submit = async () => {
    if (pending.current || busy || blocked || (!operation.current && (hasProblems(problems) || !file))) return;
    pending.current = true;
    setBusy(true);
    if (!operation.current) onHeldChange?.(true);
    setError('');
    try {
      check();
      let command = operation.current;
      if (!command) {
        if (!file) return;
        command = await create(helpers, file);
        beforeWrite();
        operation.current = command;
        setHeld(true);
      }
      let absent = false;
      if (command.uncertain && !command.confirmed) {
        command.confirmed = await lookup(command, helpers);
        absent = !command.confirmed;
      }
      if (!command.confirmed) {
        try {
          await record(command, helpers);
          command.confirmed = true;
        } catch (cause) {
          if (!absent || !isClientRefusal(failureStatus(cause))) throw cause;
          command.confirmed = await lookup(command, helpers);
          if (!command.confirmed) {
            operation.current = null;
            setError(messages.refused);
            return;
          }
        }
      }
      await onRecorded();
      operation.current = null;
    } catch (cause) {
      const status = failureStatus(cause);
      settleFailedSubmission(operation, status);
      if (clearUploadOnConflict && status === 409 && !operation.current) upload.current = null;
      try {
        check();
      } catch {
        return;
      }
      setError(
        refusalSentence(cause, REGISTER_AWARD_UNMET_COPY) ?? apiErrorSentence(cause, messages.failed, messages.failed),
      );
    } finally {
      pending.current = false;
      if (live.current) {
        setBusy(false);
        if (!operation.current) {
          setHeld(false);
          onHeldChange?.(false);
        }
      }
    }
  };
  return { busy, held, error, submit };
}
