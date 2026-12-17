import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { REGISTER_ALLOTMENT_COPY as COPY } from '../constants/business/register-allotments';
import type { OwnCompanyAppointment, RegisterDecisionKind, TokenHoldersResponse } from '../types';
import { peopleFrom } from '../utils/people';
import { appointmentForRegisterStep, hasCurrentRegisterReadAuthority, registerSteps } from '../utils/register-commands';
import { allotmentsKey, useRegisterAllotments } from './useRegisterAllotments';
import { registerHoldersKey } from './useCompanyOwnership';
import { ownAppointmentsKey, useOwnAppointments } from './useOwnAppointments';
import { allPeopleKey, usePeople } from './usePeople';
import { entriesKey } from './useShareholder';
import type { OrderSubmissionOwner, OrderSubmissionSession } from './useSubmissionOwner';

export function useInvestorIssues({
  owner,
  company,
  register,
  guard,
  accountGuard,
  sourceReady = true,
  visible = true,
  onHeldChange,
  open,
  draft,
  onClosed,
  session,
}: {
  owner: OrderSubmissionOwner;
  company: string;
  register: TokenHoldersResponse;
  guard: () => void;
  accountGuard?: () => void;
  sourceReady?: boolean;
  visible?: boolean;
  onHeldChange?: (token: string, held: boolean) => void;
  open: boolean;
  draft: 'open' | 'paused' | 'closed';
  onClosed: (recorded?: boolean) => void;
  session?: OrderSubmissionSession;
}) {
  const client = useQueryClient();
  const [editing, setEditing] = useState<OwnCompanyAppointment | null>(null);
  const [formHeld, setFormHeld] = useState(false);
  const [prepared, setPrepared] = useState('');
  const [decisionHolds, setDecisionHolds] = useState<Record<string, boolean>>({});
  const live = useRef(true);
  const writeReady = useRef(false);
  const sourceAvailable = useRef(sourceReady);
  const privateAvailable = useRef(false);
  const appointments = useOwnAppointments(owner, accountGuard ?? guard, session ? { session } : {});
  const readable =
    appointments.isSuccess && !appointments.isFetching && hasCurrentRegisterReadAuthority(appointments.data, company);
  useLayoutEffect(() => {
    sourceAvailable.current = sourceReady;
  }, [sourceReady]);
  useLayoutEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  const authority = useMemo(
    () => () => {
      guard();
      if (!live.current) throw new Error('This allotment section is no longer open.');
      const state = client.getQueryState(ownAppointmentsKey(owner));
      if (state?.status !== 'success' || state.fetchStatus !== 'idle')
        throw new Error('Refresh the register and current company appointments.');
      const current = client.getQueryData<OwnCompanyAppointment[]>(ownAppointmentsKey(owner)) ?? [];
      if (!hasCurrentRegisterReadAuthority(current, company))
        throw new Error('A current company register appointment is required.');
    },
    [guard, company, client, owner],
  );
  const check = useMemo(
    () => () => {
      authority();
      if (!sourceAvailable.current) throw new Error('Refresh the register and current company appointments.');
    },
    [authority],
  );
  const token = register.token.uuid;
  const allotments = useRegisterAllotments(owner, company, token, check, readable && sourceReady, session);
  const financialGuard = () => {
    check();
    const current = client.getQueryState(allotmentsKey(owner, token));
    if (!privateAvailable.current || current?.status !== 'success' || current.fetchStatus !== 'idle')
      throw new Error('Refresh the external allotments before reading private sources.');
  };
  const appointment =
    readable && appointments.isSuccess ? appointmentForRegisterStep(appointments.data, company, 'prepare') : undefined;
  const supported = register.initialized;
  const members = usePeople(
    owner,
    token,
    check,
    (open || !!editing) && !!appointment && supported && sourceReady,
    session,
  );
  const financialReady = allotments.isSuccess && allotments.fetchStatus === 'idle';
  const privateReady = readable && financialReady && sourceReady && !appointments.isError;
  const blocked =
    !readable ||
    !financialReady ||
    !sourceReady ||
    allotments.isFetching ||
    allotments.isError ||
    appointments.isFetching ||
    appointments.isError ||
    !supported;
  useLayoutEffect(() => {
    writeReady.current = !blocked && visible;
    privateAvailable.current = privateReady && visible;
  }, [blocked, privateReady, visible]);
  const recordHeld = useCallback((uuid: string, held: boolean) => {
    setDecisionHolds((current) => (current[uuid] === held ? current : { ...current, [uuid]: held }));
  }, []);
  const held = formHeld || Object.values(decisionHolds).some(Boolean);
  if (open && !editing && appointment && supported && privateReady && !blocked && !held) setEditing(appointment);
  if (draft === 'closed' && editing && !formHeld) setEditing(null);
  useEffect(() => {
    onHeldChange?.(token, held);
    return () => onHeldChange?.(token, false);
  }, [onHeldChange, token, held]);
  const refresh = async (throwOnError = false) => {
    guard();
    await appointments.refetch({ throwOnError });
    check();
    await allotments.refetch({ throwOnError });
    check();
    await Promise.all([
      client.invalidateQueries({ queryKey: registerHoldersKey(owner) }),
      client.invalidateQueries({ queryKey: entriesKey(owner, token) }),
      client.invalidateQueries({ queryKey: allPeopleKey(owner) }),
    ]);
  };
  const steps = registerSteps(appointments.isSuccess ? appointments.data : [], company);
  const formGuard = () => {
    check();
    if (
      !writeReady.current ||
      appointmentForRegisterStep(
        client.getQueryData<OwnCompanyAppointment[]>(ownAppointmentsKey(owner)) ?? [],
        company,
        'prepare',
      )?.uuid !== editing?.uuid
    )
      throw new Error('Refresh the register and your preparation appointment.');
  };
  const decisionGuard = (kind: RegisterDecisionKind) => {
    check();
    if (
      !writeReady.current ||
      !appointmentForRegisterStep(
        client.getQueryData<OwnCompanyAppointment[]>(ownAppointmentsKey(owner)) ?? [],
        company,
        kind,
      )
    )
      throw new Error('Refresh the register and your appointment before a new decision.');
  };
  const cancel = () => onClosed();
  const recorded = async (uuid: string) => {
    check();
    await refresh(true);
    authority();
    setPrepared(uuid);
    setEditing(null);
    onClosed(true);
  };
  const loading =
    !appointments.isError &&
    (!appointments.isSuccess ||
      appointments.isFetching ||
      !sourceReady ||
      (readable && (allotments.isPending || allotments.isFetching)));
  const listed = visible && privateReady && draft !== 'open';
  return {
    allotments,
    appointments,
    appointment,
    blocked,
    cancel,
    decisionGuard,
    decisionHolds,
    editing,
    empty: privateReady && allotments.data?.length === 0,
    financialGuard,
    formGuard,
    formShown: !!editing && open && visible && privateReady && members.isSuccess && !members.isFetching,
    formVisible: visible && privateReady && members.isSuccess && !members.isFetching,
    held,
    listed,
    loading,
    members,
    people: peopleFrom(members.data),
    prepare: !!appointment && supported,
    prepared,
    privateReady,
    readOnlyNote: COPY.READ_ONLY_NOTE,
    readable,
    recordHeld,
    recorded,
    refresh,
    refreshRecords: () => allotments.refetch({ cancelRefetch: false, throwOnError: true }),
    setFormHeld,
    steps,
    supported,
  };
}
