import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  hasCurrentRegisterReadAuthority,
  appointmentForRegisterStep,
  peopleFrom,
  type RecordRow,
  type RegisterDecisionKind,
  type OwnCompanyAppointment,
  REGISTER_GRANT_COPY as COPY,
  type OrderSubmissionOwner,
  type TokenHoldersResponse,
  registerHoldersKey,
  useOwnAppointments,
  ownAppointmentsKey,
  allPeopleKey,
  usePeople,
  awardsKey,
  companyAwardsKey,
  grantsKey,
  usePreparedGrant,
  useRegisterAward,
  useRegisterGrants,
  registerSteps,
  entriesKey,
} from '@ledova/shared';

import { GrantForm } from './GrantForm';
import { GrantRecord } from './GrantRecord';
import { LoadError, Loading } from '@components/Ledger';

export function useNonPaidIssues({
  owner,
  guard,
  register,
  company,
  sourceReady = true,
  visible = true,
  onHeldChange,
  member,
  onMemberChange,
  award: awardUuid = '',
  focusRecord,
  open,
  draft,
  onClosed,
  reviewTarget,
  onReviewChange,
}: {
  owner: OrderSubmissionOwner;
  guard: () => void;
  register: TokenHoldersResponse;
  company: string;
  sourceReady?: boolean;
  visible?: boolean;
  onHeldChange?: (token: string, held: boolean) => void;
  member: string;
  onMemberChange: (member: string) => void;
  award?: string;
  focusRecord?: { key: string; uuid: string };
  open: boolean;
  draft: 'open' | 'paused' | 'closed';
  onClosed: (recorded?: boolean) => void;
  reviewTarget: HTMLElement | null;
  onReviewChange: (uuid: string, open: boolean) => void;
}) {
  const client = useQueryClient();
  const token = register.token.uuid;
  const source = useRef(sourceReady);
  useLayoutEffect(() => {
    source.current = sourceReady;
  }, [sourceReady]);
  const appointments = useOwnAppointments(owner, guard);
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
  const grants = useRegisterGrants(owner, company, token, check, readable && !appointments.isFetching && sourceReady);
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
  const newEffectGuard = (kind: RegisterDecisionKind) => {
    privateGuard();
    const rows = client.getQueryData<OwnCompanyAppointment[]>(ownAppointmentsKey(owner)) ?? [];
    if (!supported || !appointmentForRegisterStep(rows, company, kind))
      throw new Error('Current company authority is required for this issue.');
  };
  const supported = register.initialized;
  const appointment =
    readable && appointments.isSuccess ? appointmentForRegisterStep(appointments.data, company, 'prepare') : undefined;
  const reading = (open || !!formAppointment) && !!appointment && supported && sourceReady;
  const people = usePeople(owner, token, check, reading);
  const award = useRegisterAward(owner, company, token, awardUuid, check, reading);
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
  const form = (shown || !!formAppointment) && (
    <div hidden={!shown} className="flex flex-col gap-3">
      {stale ? (
        <LoadError retry={retry} busy={busy}>
          The non-paid issue form could not be loaded.
        </LoadError>
      ) : appointments.isSuccess && !appointment && !formAppointment ? (
        <p className="text-sm text-text-muted">{COPY.READ_ONLY_NOTE}</p>
      ) : award.isSuccess && people.isSuccess && !recipientReady ? (
        <p className="text-sm text-text-muted">
          This award’s recipient needs current retained particulars before a grant can be prepared.
        </p>
      ) : (
        !formVisible && <Loading>Loading the non-paid issue form…</Loading>
      )}
      {formAppointment && (
        <div hidden={!formVisible}>
          <GrantForm
            key={`${formAppointment.uuid}/${awardUuid}/${member}`}
            owner={owner}
            guard={check}
            company={company}
            token={token}
            people={peopleFrom(people.data)}
            classLabel={register.token.name + ' (' + register.token.symbol + ')'}
            member={member}
            onMemberChange={onMemberChange}
            appointment={formAppointment}
            blocked={!open || !ready || stale || busy}
            visible={formVisible}
            onHeldChange={setFormHeld}
            canPrepare={
              supported &&
              recipientReady &&
              !!appointmentForRegisterStep(
                appointments.isSuccess ? appointments.data.filter((item) => item.uuid === formAppointment.uuid) : [],
                company,
                'prepare',
              )
            }
            onRefused={retry}
            onCancel={() => onClosed()}
            onRecorded={(uuid) => {
              record(uuid);
              setFormAppointment(null);
              onClosed(true);
            }}
            award={awardUuid ? award.data : undefined}
            awardMember={awardMember}
          />
        </div>
      )}
    </div>
  );
  const loading = readable && !appointments.isFetching && (grants.isPending || grants.isFetching);
  const status =
    !loading && sourceReady && readable && grants.isError ? (
      <LoadError retry={() => refresh().catch(() => {})} busy={grants.isFetching || appointments.isFetching}>
        Non-paid issues could not be loaded.
      </LoadError>
    ) : null;
  const listed = visible && privateReady && draft !== 'open';
  const records: RecordRow<ReactNode>[] = (grants.data ?? []).map((grant) => ({
    uuid: grant.uuid,
    stage: grant.stage,
    companyEventOn: grant.companyEventOn,
    createdAt: grant.createdAt,
    shown: listed,
    held: heldRecords.has(grant.uuid),
    render: ({ collapsed, ruled }) => (
      <GrantRecord
        grant={grant}
        onPrepared={supported && prepared === grant.uuid ? review : undefined}
        steps={steps}
        guard={privateGuard}
        newEffectGuard={newEffectGuard}
        visible={listed}
        collapsed={collapsed}
        ruled={ruled}
        focusKey={focusRecord?.uuid === grant.uuid ? focusRecord.key : prepared === grant.uuid ? prepared : undefined}
        onHeldChange={recordHeld}
        onSettled={refresh}
        classLabel={`${register.token.name} (${register.token.symbol})`}
        reviewTarget={reviewTarget}
        onReviewChange={onReviewChange}
      />
    ),
  }));
  return {
    form,
    loading,
    status,
    records,
    empty: privateReady && grants.data?.length === 0,
    held,
    formShown: shown && !!formAppointment && formVisible,
    refreshRecords: () => grants.refetch({ cancelRefetch: false, throwOnError: true }),
  };
}
