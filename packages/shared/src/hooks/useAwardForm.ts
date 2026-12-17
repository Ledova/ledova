import { useState } from 'react';
import { REGISTER_AWARD_COPY as COPY } from '../constants/business/register-awards';
import { getRegisterAward, recordRegisterAward } from '../services/register-awards';
import type { OwnCompanyAppointment, RegisterAwardPreparation, RegisterEvidenceFile } from '../types';
import { utcToday } from '../utils/date';
import { createUserFriendlyError, failureStatus } from '../utils/errors';
import { NEW_PERSON_PROBLEMS, personRequest, type Person } from '../utils/people';
import { isRecordedRegisterAward } from '../utils/register-awards';
import { useApiClient } from './useApiClient';
import { useAwardSubmission } from './useAwardSubmission';
import type { Problems } from './useErrorSummary';
import type { OrderSubmissionSession } from './useSubmissionOwner';

type Command = { request: RegisterAwardPreparation; confirmed: boolean; uncertain: boolean };

export function useAwardForm({
  company,
  token,
  people,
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
  company: string;
  token: string;
  people: Person[];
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
  const [memberId] = useState(newKey);
  const [member, setMember] = useState('new');
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [shares, setShares] = useState('');
  const [termsOn, setTermsOn] = useState(utcToday);
  const [terms, setTerms] = useState('');
  const [schedule, setSchedule] = useState('');
  const [file, setFile] = useState<RegisterEvidenceFile | null>(null);
  const today = utcToday();
  const problems: Problems<'name' | 'address' | 'shares' | 'termsOn' | 'terms' | 'file' | 'schedule'> = {
    name: member === 'new' && !name.trim() && NEW_PERSON_PROBLEMS.NAME,
    address: member === 'new' && !address.trim() && NEW_PERSON_PROBLEMS.ADDRESS,
    shares:
      (!/^[1-9]\d*$/.test(shares) || BigInt(shares) >= 2n ** 256n) &&
      'Enter a positive whole number of promised shares.',
    termsOn:
      (!/^\d{4}-\d{2}-\d{2}$/.test(termsOn) || termsOn > today) && 'Enter an agreement date no later than today (UTC).',
    terms: !terms.trim() && 'Give the agreement terms.',
    file: !file && 'Choose the agreement document.',
    schedule: !schedule.trim() && 'Give the recorded schedule.',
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
      unavailable: 'Refresh company access and award records before continuing.',
      closed: 'This award form is closed. Reopen it before continuing.',
      upload: 'The uploaded agreement could not be confirmed. Upload it again.',
      refused:
        'The original award was not recorded and the request was refused. Close this form and start again with current company authority.',
      failed: COPY.RECORDING_FAILED,
    },
    create: async ({ upload }, target) => {
      if (!canPrepare) throw createUserFriendlyError('Current preparation authority is required to record an award.');
      const receipt = await upload(target, company, appointment.uuid);
      const body = {
        appointment: appointment.uuid,
        tokenId: token,
        ...personRequest(member, people, memberId, name, address),
        shares,
        termsOn,
        terms: terms.trim(),
        schedule: schedule.trim(),
        agreementEvidence: receipt.uuid,
      };
      return { request: { operationId: newKey(), ...body }, confirmed: false, uncertain: false };
    },
    lookup: async (command, { check, config }) => {
      try {
        check();
        const { data } = await getRegisterAward(apiClient, command.request.operationId, config());
        check();
        if (!isRecordedRegisterAward(data, command.request, company))
          throw createUserFriendlyError(COPY.RECORDING_FAILED);
        return true;
      } catch (cause) {
        check();
        if (failureStatus(cause) !== 404) throw cause;
        return false;
      }
    },
    record: async (command, { check, config }) => {
      check();
      const { data } = await recordRegisterAward(apiClient, command.request, config());
      check();
      if (!isRecordedRegisterAward(data, command.request, company))
        throw createUserFriendlyError(COPY.RECORDING_FAILED);
    },
  });
  return {
    member,
    setMember,
    name,
    setName,
    address,
    setAddress,
    shares,
    setShares,
    termsOn,
    setTermsOn,
    terms,
    setTerms,
    schedule,
    setSchedule,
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
