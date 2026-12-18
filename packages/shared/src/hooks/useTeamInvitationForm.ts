import { useRef, useState } from 'react';
import { useMountedRef } from './useMountedRef';
import { createCompanyTeamInvitation } from '../services/company-authority';
import type { CompanyCapability, OwnCompanyAppointment } from '../types';
import { sameScope } from '../utils/appointments';
import { addCalendarDays, isCalendarDate, utcToday } from '../utils/date';
import { failureSentence } from '../utils/errors';
import { guardedCall } from '../utils/guarded';
import { useApiClient } from './useApiClient';
import { hasProblems, type Problems } from './useErrorSummary';
import type { OrderSubmissionSession } from './useSubmissionOwner';

export function useTeamInvitationForm({
  source,
  available,
  disabled,
  guard,
  onRecorded,
  onBusy,
  incomplete = {},
  session,
  newKey = () => crypto.randomUUID(),
}: {
  source: OwnCompanyAppointment;
  available: CompanyCapability[];
  disabled: boolean;
  guard: () => void;
  onRecorded: () => void;
  onBusy: (value: boolean) => void;
  incomplete?: Partial<Record<'deadline' | 'expiry', boolean>>;
  session?: OrderSubmissionSession;
  newKey?: () => string;
}) {
  const apiClient = useApiClient();
  const [personal, setPersonal] = useState<CompanyCapability[]>([]);
  const [delegatable, setDelegatable] = useState<CompanyCapability[]>([]);
  const [deadline, setDeadline] = useState('');
  const [expiry, setExpiry] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [recorded, setRecorded] = useState<{ code: string | null } | null>(null);
  const keyRef = useRef<string | null>(null);
  const pending = useRef(false);
  const mounted = useMountedRef();
  const check = () => {
    guard();
    if (!mounted.current) throw new Error('Your selected appointment changed. Reopen the invitation.');
  };
  const change = (apply: () => void) => {
    keyRef.current = null;
    setError('');
    apply();
  };
  const toggle = (values: CompanyCapability[], value: CompanyCapability) =>
    values.includes(value) ? values.filter((item) => item !== value) : [...values, value].sort();
  const today = utcToday();
  const problems: Problems<'actions' | 'deadline' | 'expiry'> = {
    actions: !personal.length && !delegatable.length && 'Choose at least one action for the appointee or to delegate.',
    deadline:
      (incomplete.deadline ||
        (!!deadline && (!isCalendarDate(deadline) || deadline < today || deadline > addCalendarDays(today, 29)))) &&
      'Enter an invitation deadline from today to 29 days ahead (UTC), or clear it.',
    expiry:
      (incomplete.expiry || (!!expiry && (!isCalendarDate(expiry) || expiry < today))) &&
      'Enter an appointment expiry no earlier than today (UTC), or clear it.',
  };
  const send = async () => {
    if (disabled || pending.current || recorded || hasProblems(problems)) return;
    pending.current = true;
    setBusy(true);
    onBusy(true);
    setError('');
    try {
      const { data, status } = await guardedCall(check, () => {
        if (![...personal, ...delegatable].every((value) => available.includes(value)))
          throw new Error('Your delegation scope changed. Choose the permitted actions again.');
        const key = (keyRef.current ??= newKey());
        return createCompanyTeamInvitation(
          apiClient,
          {
            company: source.company,
            inviterAppointment: source.uuid,
            idempotencyKey: key,
            capabilities: personal,
            delegatableCapabilities: delegatable,
            ...(deadline ? { acceptanceDeadline: `${deadline}T23:59:59Z` } : {}),
            ...(expiry ? { appointmentExpiresAt: `${expiry}T23:59:59Z` } : {}),
          },
          { ...session?.requestConfig(), ledovaSubmissionGuard: check },
        );
      });
      if (
        typeof data.uuid !== 'string' ||
        !data.uuid ||
        data.company !== source.company ||
        data.inviterAppointment !== source.uuid ||
        data.idempotencyKey !== keyRef.current ||
        !sameScope(data.capabilities, personal) ||
        !sameScope(data.delegatableCapabilities, delegatable) ||
        (deadline && Date.parse(data.acceptanceDeadline) !== Date.parse(`${deadline}T23:59:59Z`)) ||
        (expiry
          ? Date.parse(data.appointmentExpiresAt ?? '') !== Date.parse(`${expiry}T23:59:59Z`)
          : data.appointmentExpiresAt !== null) ||
        !Number.isFinite(Date.parse(data.acceptanceDeadline)) ||
        !(
          (status === 200 && data.code === null) ||
          (status === 201 && typeof data.code === 'string' && /^[A-Za-z0-9_-]{43}$/.test(data.code))
        )
      )
        throw new Error('The invitation outcome could not be confirmed. Retry with the same details.');
      setRecorded({ code: data.code });
      onRecorded();
    } catch (failure) {
      if (mounted.current) {
        try {
          guard();
          setError(failureSentence(failure, 'The invitation could not be recorded. Retry with the same details.'));
        } catch {
          return;
        }
      }
    } finally {
      pending.current = false;
      onBusy(false);
      if (mounted.current) setBusy(false);
    }
  };
  return {
    personal,
    setPersonal,
    delegatable,
    setDelegatable,
    deadline,
    setDeadline,
    expiry,
    setExpiry,
    busy,
    error,
    problems,
    recorded,
    setRecorded,
    keyRef,
    change,
    toggle,
    send,
  };
}
