import { useMemo, useState, type ReactNode } from 'react';
import { Text } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import {
  AUTH_QUERY_KEY,
  USER_PREFERENCES_QUERY_KEY,
  appointmentForRegisterStep,
  companyPeopleKey,
  createUserFriendlyError,
  ownAppointmentsKey,
  ownerGuard,
  registerClassesKey,
  registerSteps,
  REGISTER_IMPORT_COPY as COPY,
  useCompanyPeople,
  useLatestRef,
  useOwnAppointments,
  useRegisterClasses,
  type Company,
  type OwnCompanyAppointment,
  type RegisterSteps,
} from '@ledova/shared';
import { LoadError, Loading } from '../../components/Ledger';
import { Page } from '../../components/Page';
import { RegisterAccess } from '../../components/RegisterAccess';
import type { RetainedCompanyScopeProps } from '../../hooks/useRetainedCompanyScope';
import { orderSubmissionSession } from '../../services/orderSubmissions';
import { NO_MEMBERS, TITLE, type Flow } from './ClassSetupShared';
import { FreshClass } from './FreshClass';
import { useLedgerStyles } from './useLedgerStyles';

export function NewClassSetup({
  owner,
  currentOwner,
  accountOwner,
  available,
  company,
  onContinue,
  ...flow
}: Flow &
  RetainedCompanyScopeProps & {
    onContinue: (token: string) => void;
  }) {
  const look = useLedgerStyles();
  const client = useQueryClient();
  const [held, setHeld] = useState(false);
  const [rightsHeld, setRightsHeld] = useState(false);
  const [retained, setRetained] = useState<{ company: Pick<Company, 'uuid' | 'name'>; steps: RegisterSteps } | null>(
    null,
  );
  const guard = useMemo(() => ownerGuard(owner, currentOwner), [owner, currentOwner]);
  const accountGuard = useMemo(() => ownerGuard(owner, accountOwner), [owner, accountOwner]);
  const appointments = useOwnAppointments(owner, accountGuard, { session: orderSubmissionSession });
  const classes = useRegisterClasses(owner, accountGuard, orderSubmissionSession, available);
  const chosen = (appointments.data ?? [])
    .filter(
      (appointment) =>
        appointment.company === company &&
        !appointment.revokedAt &&
        registerSteps([appointment], appointment.company).prepare,
    )
    .map((appointment) => ({ uuid: appointment.company, name: appointment.companyName }))[0];
  const steps = chosen && appointments.data ? registerSteps(appointments.data, chosen.uuid) : null;
  const members = useCompanyPeople(owner, company, guard, available && !!steps?.prepare, orderSubmissionSession);
  const ready =
    available &&
    classes.isSuccess &&
    !classes.isFetching &&
    appointments.isSuccess &&
    !appointments.isFetching &&
    !!steps?.prepare &&
    members.isSuccess &&
    !members.isFetching;
  const stale = classes.isError || appointments.isError || members.isError;
  if (
    !held &&
    ready &&
    chosen &&
    steps &&
    (retained?.company.uuid !== chosen.uuid ||
      retained.company.name !== chosen.name ||
      retained.steps.prepare?.uuid !== steps.prepare?.uuid)
  )
    setRetained({ company: chosen, steps });
  const context = held || !ready ? retained : chosen && steps ? { company: chosen, steps } : retained;
  const showForm = available && !stale && !!context && !!steps?.prepare && (held || ready);
  const current = useLatestRef({ steps, ready }, [steps, ready]);
  const retry = () => {
    void appointments.refetch();
    void classes.refetch();
    if (available && steps?.prepare) void members.refetch();
  };
  const checkCurrent = () => {
    guard();
    for (const key of [
      AUTH_QUERY_KEY,
      USER_PREFERENCES_QUERY_KEY,
      ownAppointmentsKey(owner),
      registerClassesKey(owner),
      companyPeopleKey(owner, company),
    ]) {
      const state = client.getQueryState(key);
      if (state?.status !== 'success' || state.fetchStatus !== 'idle')
        throw createUserFriendlyError('Refresh current company authority and records before continuing.');
    }
    const rows = client.getQueryData<OwnCompanyAppointment[]>(ownAppointmentsKey(owner)) ?? [];
    const appointment = registerSteps(
      rows.filter((item) => !item.revokedAt),
      company,
    ).prepare;
    if (
      !current.current.ready ||
      !appointment ||
      appointment.uuid !== steps?.prepare?.uuid ||
      current.current.steps?.prepare?.uuid !== steps?.prepare?.uuid
    )
      throw createUserFriendlyError('Your company or authority changed. Reopen this action.');
  };
  let content: ReactNode;
  if (stale)
    content = (
      <LoadError retry={retry} busy={classes.isFetching || appointments.isFetching || members.isFetching}>
        The register or your appointments could not be loaded.
      </LoadError>
    );
  else if (appointments.isSuccess && !appointments.isFetching && !steps?.prepare)
    content = <Text style={look.muted}>{COPY.READ_ONLY_NOTE}</Text>;
  return (
    <Page
      testID="register-setup-scroll"
      title={TITLE}
      held={rightsHeld}
      available={showForm}
      unavailable={
        !available ? <RegisterAccess owner={owner} /> : (content ?? <Loading>Loading the register…</Loading>)
      }
    >
      {context && (
        <FreshClass
          key={`${owner.userUuid}/${context!.company.uuid}`}
          owner={owner}
          guard={guard}
          company={context!.company}
          checkCurrent={checkCurrent}
          classes={(classes.data ?? []).filter((token) => token.companyUuid === context!.company.uuid)}
          companyMembers={members.data ?? NO_MEMBERS}
          steps={steps ?? context!.steps}
          ready={ready && chosen?.uuid === context!.company.uuid}
          visible={showForm}
          onHeldChange={setHeld}
          onRightsHeldChange={setRightsHeld}
          onConflict={retry}
          onContinue={onContinue}
          administrator={
            appointmentForRegisterStep(
              (appointments.data ?? []).filter((row) => row.capabilities.includes('admin') && !row.revokedAt),
              context.company.uuid,
              'prepare',
            )?.uuid
          }
          {...flow}
        />
      )}
    </Page>
  );
}
