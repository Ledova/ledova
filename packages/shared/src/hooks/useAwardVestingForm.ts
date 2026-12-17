import { useState } from 'react';
import { REGISTER_AWARD_COPY as COPY } from '../constants/business/register-awards';
import { getRegisterAwardVesting, recordRegisterAwardVesting } from '../services/register-awards';
import type {
  OwnCompanyAppointment,
  RegisterAward,
  RegisterAwardVestingPreparation,
  RegisterEvidenceFile,
} from '../types';
import { utcToday } from '../utils/date';
import { createUserFriendlyError, failureStatus } from '../utils/errors';
import { isRecordedRegisterAwardVesting } from '../utils/register-awards';
import { useApiClient } from './useApiClient';
import { useAwardSubmission } from './useAwardSubmission';
import type { Problems } from './useErrorSummary';
import type { OrderSubmissionSession } from './useSubmissionOwner';

type Command = { request: RegisterAwardVestingPreparation; confirmed: boolean; uncertain: boolean };

export function useAwardVestingForm({
  award,
  appointment,
  guard,
  blocked,
  onRecorded,
  onHeldChange,
  visible = true,
  canPrepare = true,
  newKey,
  session,
}: {
  award: RegisterAward;
  appointment: OwnCompanyAppointment;
  guard: () => void;
  blocked: boolean;
  onRecorded: () => Promise<unknown>;
  onHeldChange?: (held: boolean) => void;
  visible?: boolean;
  canPrepare?: boolean;
  newKey: () => string;
  session?: OrderSubmissionSession;
}) {
  const apiClient = useApiClient();
  const [shares, setShares] = useState('');
  const [vestedOn, setVestedOn] = useState(utcToday);
  const [file, setFile] = useState<RegisterEvidenceFile | null>(null);
  const today = utcToday();
  const problems: Problems<'shares' | 'vestedOn' | 'file'> = {
    shares:
      (!/^[1-9]\d*$/.test(shares) || BigInt(shares) > BigInt(award.unvestedRemainingShares)) &&
      'Enter a positive whole quantity within the award’s unvested shares.',
    vestedOn:
      (!/^\d{4}-\d{2}-\d{2}$/.test(vestedOn) || vestedOn > today) && 'Enter a vesting date no later than today (UTC).',
    file: !file && 'Choose the company’s evidence for this vesting event.',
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
    messages: {
      unavailable: 'Refresh company access and vesting records before continuing.',
      closed: 'This vesting form is closed. Reopen it before continuing.',
      upload: 'The uploaded vesting evidence could not be confirmed. Upload it again.',
      refused:
        'The original vesting event was not recorded and the request was refused. Close this form and start again with current company authority.',
      failed: COPY.VESTING_FAILED,
    },
    create: async ({ upload }, target) => {
      if (!canPrepare) throw createUserFriendlyError('Current preparation authority is required to record vesting.');
      const receipt = await upload(target, award.company, appointment.uuid);
      const body = {
        appointment: appointment.uuid,
        award: award.uuid,
        shares,
        vestedOn,
        evidence: receipt.uuid,
      };
      return { request: { operationId: newKey(), ...body }, confirmed: false, uncertain: false };
    },
    lookup: async (command, { check, config }) => {
      try {
        check();
        const { data } = await getRegisterAwardVesting(apiClient, command.request.operationId, config());
        check();
        if (!isRecordedRegisterAwardVesting(data, command.request, award.company))
          throw createUserFriendlyError(COPY.VESTING_FAILED);
        return true;
      } catch (cause) {
        check();
        if (failureStatus(cause) !== 404) throw cause;
        return false;
      }
    },
    record: async (command, { check, config }) => {
      check();
      const { data } = await recordRegisterAwardVesting(apiClient, command.request, config());
      check();
      if (!isRecordedRegisterAwardVesting(data, command.request, award.company))
        throw createUserFriendlyError(COPY.VESTING_FAILED);
    },
  });
  return { shares, setShares, vestedOn, setVestedOn, file, setFile, busy, held, error, today, problems, submit };
}
