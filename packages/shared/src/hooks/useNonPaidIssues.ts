import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { REGISTER_GRANT_COPY as COPY } from '../constants/business/register-grants';
import type { OwnCompanyAppointment, TokenHoldersResponse } from '../types';
import { peopleFrom } from '../utils/people';
import { appointmentForRegisterStep, hasCurrentRegisterReadAuthority, registerSteps } from '../utils/register-commands';
import { awardsKey, companyAwardsKey, useRegisterAward } from './useRegisterAwards';
import { grantsKey, usePreparedGrant, useRegisterGrants } from './useRegisterGrants';
import { allPeopleKey, usePeople } from './usePeople';
import { ownAppointmentsKey, useOwnAppointments } from './useOwnAppointments';
import { registerHoldersKey } from './useCompanyOwnership';
import { entriesKey } from './useShareholder';
import type { OrderSubmissionOwner, OrderSubmissionSession } from './useSubmissionOwner';

export function useNonPaidIssues({
  owner,
  guard,
  accountGuard,
  register,
  company,
  sourceReady = true,
  visible = true,
  onHeldChange,
  award: awardUuid = '',
  open,
  draft,
  onClosed,
  session,
}: {
  owner: OrderSubmissionOwner;
  guard: () => void;
  accountGuard?: () => void;
  register: TokenHoldersResponse;
  company: string;
  sourceReady?: boolean;
  visible?: boolean;
  onHeldChange?: (token: string, held: boolean) => void;
  award?: string;
  open: boolean;
  draft: 'open' | 'paused' | 'closed';
  onClosed: (recorded?: boolean) => void;
  session?: OrderSubmissionSession;
}) {
  const client = useQueryClient();
  const token = register.token.uuid;
  const source = useRef(sourceReady);
  useLayoutEffect(() => {
    source.current = sourceReady;
  }, [sourceReady]);
  const appointments = useOwnAppointments(owner, accountGuard ?? guard, session ? { session } : {});
  const readable = hasCurrentRegisterReadAuthority(appointments.isSuccess ? appointments.data : [], company);
  const check = useMemo(
    () => () => {
      guard();
      const state = client.getQueryState<OwnCompanyAppointment[]>(ownAppointmentsKey(owner));
      if (
        !source.current ||
        state?.status !== 'success' ||
        state.fetchStatus !== 'idle' ||
        !hasCurrentRegisterReadAuthority(state.data ?? [], company)
      )
        throw new Error('Refresh the register and your current company appointment.');
    },
    [client, owner, company, guard],
  );
  const grants = useRegisterGrants(
    owner,
    company,
    token,
    check,
    readable && !appointments.isFetching && sourceReady,
    session,
  );
  const steps = appointments.isSuccess ? registerSteps(appointments.data, company) : {};
  const privateReady = sourceReady && readable && grants.isSuccess && !grants.isFetching && !appointments.isFetching;
  const privateGuard = () => {
    check();
    const state = client.getQueryState(grantsKey(owner, token));
    if (state?.status !== 'success' || state.fetchStatus !== 'idle')
      throw new Error('Refresh the non-paid issues before continuing.');
  };
  const [heldRecords, setHeldRecords] = useState<ReadonlySet<string>>(() => new Set());
  const recordHeld = useCallback((uuid: string, held: boolean) => {
    setHeldRecords((current) => {
      if (current.has(uuid) === held) return current;
      const next = new Set(current);
      if (held) next.add(uuid);
      else next.delete(uuid);
      return next;
    });
  }, []);
  const [formAppointment, setFormAppointment] = useState<OwnCompanyAppointment | null>(null);
  const [formHeld, setFormHeld] = useState(false);
  const { prepared, record, review } = usePreparedGrant(grants.isFetching);
  const held = formHeld || heldRecords.size > 0;
  useEffect(() => {
    onHeldChange?.(token, held);
    return () => onHeldChange?.(token, false);
  }, [token, held, onHeldChange]);
  const refresh = async () => {
    guard();
    await appointments.refetch({ throwOnError: true });
    check();
    await grants.refetch({ throwOnError: true });
    check();
    await Promise.all(
      [
        awardsKey(owner, token),
        companyAwardsKey(owner, company),
        registerHoldersKey(owner),
        entriesKey(owner, token),
        allPeopleKey(owner),
      ].map((queryKey) => client.invalidateQueries({ queryKey })),
    );
  };
  const supported = register.initialized;
  const newEffectGuard = (kind: Parameters<typeof appointmentForRegisterStep>[2]) => {
    privateGuard();
    const rows = client.getQueryData<OwnCompanyAppointment[]>(ownAppointmentsKey(owner)) ?? [];
    if (!supported || !appointmentForRegisterStep(rows, company, kind))
      throw new Error('Current company authority is required for this issue.');
  };
  const appointment =
    readable && appointments.isSuccess ? appointmentForRegisterStep(appointments.data, company, 'prepare') : undefined;
  const reading = (open || !!formAppointment) && !!appointment && supported && sourceReady;
  const people = usePeople(owner, token, check, reading, session);
  const award = useRegisterAward(owner, company, token, awardUuid, check, reading, session);
  const awardMember = people.data?.members.find((row) => row.member === award.data?.member) ?? null;
  const recipientReady = !awardUuid || (award.isSuccess && people.isSuccess && !!awardMember?.particularsRetained);
  const busy = appointments.isFetching || people.isFetching || (!!awardUuid && award.isFetching);
  const stale = appointments.isError || people.isError || (!!awardUuid && award.isError);
  const ready =
    sourceReady &&
    readable &&
    people.isSuccess &&
    (!awardUuid || award.isSuccess) &&
    (!!formAppointment || (!!appointment && supported && recipientReady));
  const formVisible = visible && ready && !stale && !busy;
  if (
    open &&
    formVisible &&
    appointment &&
    (!formAppointment || (!formHeld && formAppointment.uuid !== appointment.uuid))
  )
    setFormAppointment(appointment);
  if (draft === 'closed' && formAppointment && !formHeld) setFormAppointment(null);
  const retry = async () => {
    await appointments.refetch();
    void client.invalidateQueries({ queryKey: registerHoldersKey(owner) });
    if (reading) {
      void people.refetch();
      if (awardUuid) void award.refetch();
    }
  };
  const shown = open || formHeld;
  const loading = readable && !appointments.isFetching && (grants.isPending || grants.isFetching);
  const listed = visible && privateReady && draft !== 'open';
  const cancel = () => onClosed();
  const recorded = (uuid: string) => {
    record(uuid);
    setFormAppointment(null);
    onClosed(true);
  };
  return {
    appointment,
    appointments,
    award,
    awardMember,
    busy,
    cancel,
    check,
    empty: privateReady && grants.data?.length === 0,
    formAppointment,
    formShown: shown && !!formAppointment && formVisible,
    formVisible,
    grants,
    held,
    heldRecords,
    listed,
    loading,
    newEffectGuard,
    members: people,
    people: peopleFrom(people.data),
    prepare: !!appointment && supported,
    prepared,
    privateGuard,
    readOnlyNote: COPY.READ_ONLY_NOTE,
    ready,
    readable,
    recipientReady,
    recordHeld,
    recorded,
    refresh,
    refreshRecords: () => grants.refetch({ cancelRefetch: false, throwOnError: true }),
    retry,
    review,
    setFormHeld,
    shown,
    stale,
    steps,
    supported,
  };
}
