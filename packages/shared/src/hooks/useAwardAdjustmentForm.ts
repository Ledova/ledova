import { useLayoutEffect, useRef, useState } from 'react';
import { REGISTER_AWARD_COPY as COPY } from '../constants/business/register-awards';
import {
  getRegisterAwardEnd,
  getRegisterAwardVestingReversal,
  recordRegisterAwardEnd,
  recordRegisterAwardVestingReversal,
} from '../services/register-awards';
import type {
  OwnCompanyAppointment,
  RegisterAward,
  RegisterAwardEndPreparation,
  RegisterAwardVestingReversalPreparation,
  RegisterEvidenceFile,
} from '../types';
import { utcToday } from '../utils/date';
import { createUserFriendlyError, failureStatus } from '../utils/errors';
import { isRecordedRegisterAwardEnd, isRecordedRegisterAwardVestingReversal } from '../utils/register-awards';
import { useApiClient } from './useApiClient';
import { useAwardSubmission } from './useAwardSubmission';
import type { Problems } from './useErrorSummary';
import type { OrderSubmissionSession } from './useSubmissionOwner';

type Command = (
  | { kind: 'end'; request: RegisterAwardEndPreparation }
  | { kind: 'reversal'; request: RegisterAwardVestingReversalPreparation }
) & { confirmed: boolean; uncertain: boolean; evidenceFingerprint: string };

export function useAwardAdjustmentForm({
  award,
  appointment,
  vesting,
  reversibleShares,
  guard,
  blocked,
  visible,
  canPrepare,
  onRecorded,
  onHeldChange,
  newKey,
  session,
}: {
  award: RegisterAward;
  appointment: OwnCompanyAppointment;
  vesting?: string;
  reversibleShares?: string;
  vestingLabel?: string;
  guard: () => void;
  blocked: boolean;
  visible: boolean;
  canPrepare: boolean;
  onRecorded: () => Promise<unknown>;
  onHeldChange: (held: boolean) => void;
  newKey: () => string;
  session?: OrderSubmissionSession;
}) {
  const apiClient = useApiClient();
  const [unvestedShares, setUnvestedShares] = useState('0');
  const [vestedShares, setVestedShares] = useState('0');
  const [reversedShares, setReversedShares] = useState('');
  const [companyEventOn, setCompanyEventOn] = useState('');
  const [reason, setReason] = useState('');
  const [file, setFile] = useState<RegisterEvidenceFile | null>(null);
  const preparable = useRef(canPrepare);
  useLayoutEffect(() => {
    preparable.current = canPrepare;
  }, [canPrepare]);
  const today = utcToday();
  const whole = (value: string) => /^\d+$/.test(value);
  const problems: Problems<
    'reversedShares' | 'unvestedShares' | 'vestedShares' | 'companyEventOn' | 'reason' | 'file'
  > = {
    reversedShares:
      vesting &&
      (!/^[1-9]\d*$/.test(reversedShares) ||
        !reversibleShares ||
        BigInt(reversedShares) > BigInt(reversibleShares) ||
        BigInt(reversedShares) > BigInt(award.availableShares)) &&
      'Enter a positive whole quantity within this vesting’s unreversed shares and the available unissued rights.',
    unvestedShares:
      !vesting &&
      (!whole(unvestedShares) || BigInt(unvestedShares) > BigInt(award.unvestedRemainingShares)
        ? 'Enter a whole quantity within the award’s unvested shares.'
        : whole(vestedShares) &&
          BigInt(unvestedShares) + BigInt(vestedShares) === 0n &&
          'Choose unvested or vested unissued quantities within the remaining entitlement.'),
    vestedShares:
      !vesting &&
      (!whole(vestedShares) || BigInt(vestedShares) > BigInt(award.availableShares)) &&
      'Enter a whole quantity within the award’s vested unissued shares.',
    companyEventOn:
      (!/^\d{4}-\d{2}-\d{2}$/.test(companyEventOn) || companyEventOn > today) &&
      'Enter a company event date no later than today (UTC).',
    reason: !reason.trim() && 'Enter the company’s reason.',
    file: !file && 'Choose the company’s supporting evidence.',
  };
  const { busy, held, error, submit } = useAwardSubmission<Command>({
    guard,
    blocked,
    visible,
    session,
    newKey,
    file,
    problems,
    onHeldChange,
    onRecorded,
    clearUploadOnConflict: false,
    ensureAuthority: () => {
      if (!preparable.current) throw createUserFriendlyError('Current preparation authority is required.');
    },
    messages: {
      unavailable: 'Refresh company access and the current award records before continuing.',
      upload: 'The uploaded evidence could not be confirmed. Upload it again.',
      refused:
        'The original change was not recorded and was refused. Close this form and start again with current company authority.',
      failed: COPY.ADJUSTMENT_FAILED,
    },
    create: async ({ beforeWrite, upload }, target) => {
      beforeWrite();
      const captured = {
        unvestedShares,
        vestedShares,
        reversedShares,
        companyEventOn,
        reason: reason.trim(),
        vesting,
      };
      const receipt = await upload(target, award.company, appointment.uuid, beforeWrite);
      const common = {
        operationId: newKey(),
        appointment: appointment.uuid,
        companyEventOn: captured.companyEventOn,
        reason: captured.reason,
        evidence: receipt.uuid,
      };
      if (captured.vesting) {
        return {
          kind: 'reversal',
          request: { ...common, vesting: captured.vesting, reversedShares: captured.reversedShares },
          confirmed: false,
          uncertain: false,
          evidenceFingerprint: receipt.sha256,
        };
      }
      return {
        kind: 'end',
        request: {
          ...common,
          award: award.uuid,
          unvestedShares: captured.unvestedShares,
          vestedShares: captured.vestedShares,
        },
        confirmed: false,
        uncertain: false,
        evidenceFingerprint: receipt.sha256,
      };
    },
    lookup: async (command, { check, config }) => {
      try {
        check();
        const valid =
          command.kind === 'end'
            ? isRecordedRegisterAwardEnd(
                (await getRegisterAwardEnd(apiClient, command.request.operationId, config(check))).data,
                command.request,
                award.company,
                command.evidenceFingerprint,
              )
            : isRecordedRegisterAwardVestingReversal(
                (await getRegisterAwardVestingReversal(apiClient, command.request.operationId, config(check))).data,
                command.request,
                award.company,
                award.uuid,
                command.evidenceFingerprint,
              );
        check();
        if (!valid) throw createUserFriendlyError(COPY.ADJUSTMENT_FAILED);
        return true;
      } catch (cause) {
        check();
        if (failureStatus(cause) !== 404) throw cause;
        return false;
      }
    },
    record: async (command, { check, beforeWrite, config }) => {
      const current = command.uncertain ? check : beforeWrite;
      current();
      const valid =
        command.kind === 'end'
          ? isRecordedRegisterAwardEnd(
              (await recordRegisterAwardEnd(apiClient, command.request, config(current))).data,
              command.request,
              award.company,
              command.evidenceFingerprint,
            )
          : isRecordedRegisterAwardVestingReversal(
              (await recordRegisterAwardVestingReversal(apiClient, command.request, config(current))).data,
              command.request,
              award.company,
              award.uuid,
              command.evidenceFingerprint,
            );
      check();
      if (!valid) throw createUserFriendlyError(COPY.ADJUSTMENT_FAILED);
    },
  });
  return {
    unvestedShares,
    setUnvestedShares,
    vestedShares,
    setVestedShares,
    reversedShares,
    setReversedShares,
    companyEventOn,
    setCompanyEventOn,
    reason,
    setReason,
    file,
    setFile,
    busy,
    held,
    error,
    today,
    problems,
    submit,
  };
}
