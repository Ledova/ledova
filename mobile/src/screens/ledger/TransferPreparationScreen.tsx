import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Keyboard, Text, View } from 'react-native';
import { useNavigation, type RouteProp, usePreventRemove } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  DESTINATIONS,
  REGISTER_TRANSFER_COPY as COPY,
  appointmentForRegisterStep,
  peopleFrom,
  useOwnAppointments,
  usePeople,
  useRegisterClasses,
  useRegisters,
} from '@ledova/shared';
import { LoadError, Loading, Section } from '../../components/Ledger';
import { Page } from '../../components/Page';
import { RegisterAccess } from '../../components/RegisterAccess';
import { useOwnerGuard } from '../../hooks/useOwnerGuard';
import { useRetainedCompanyScope, type RetainedCompanyScopeProps } from '../../hooks/useRetainedCompanyScope';
import type { SignedInStackParamList } from '../../navigation/SignedInNavigator';
import { orderSubmissionSession } from '../../services/orderSubmissions';
import { TransferForm } from './TransferForm';
import { useLedgerStyles } from './useLedgerStyles';

const TITLE = DESTINATIONS.companyRegister.tasks.transfer;

export function TransferPreparationScreen({
  route,
}: {
  route: RouteProp<SignedInStackParamList, 'TransferPreparation'>;
}) {
  const { company, token, fromMember, toMember } = route.params;
  const { owner, scope, accountOwner } = useRetainedCompanyScope(
    company,
    `${company}/${token}/${fromMember ?? ''}/${toMember ?? ''}`,
  );
  if (owner && scope.scope !== undefined)
    return (
      <OwnTransfer
        key={`${owner.userUuid}/${owner.ownerAccountUuid}/${orderSubmissionSession.getEpoch()}/${scope.scope}`}
        owner={owner}
        currentOwner={scope.currentOwner}
        accountOwner={accountOwner}
        available={scope.available}
        company={company}
        token={token}
        fromMember={fromMember ?? ''}
        toMember={toMember ?? ''}
      />
    );
  return (
    <Page testID="transfer-preparation-scroll" title={TITLE}>
      <RegisterAccess owner={owner} />
    </Page>
  );
}

function OwnTransfer({
  owner,
  currentOwner,
  accountOwner,
  available,
  company,
  token,
  fromMember,
  toMember,
}: RetainedCompanyScopeProps & {
  token: string;
  fromMember: string;
  toMember: string;
}) {
  const look = useLedgerStyles();
  const navigation = useNavigation<NativeStackNavigationProp<SignedInStackParamList>>();
  const [held, setHeld] = useState(false);
  usePreventRemove(held, () => {});
  const [prepared, setPrepared] = useState<string | null>(null);
  useEffect(() => {
    if (!prepared || held) return;
    Keyboard.dismiss();
    const params = { company, token, record: prepared, outcome: COPY.PREPARED };
    if (navigation.getState()?.routes.some(({ name }) => name === 'TransferShares'))
      navigation.popTo('TransferShares', params);
    else navigation.replace('TransferShares', params);
  }, [prepared, held, navigation, company, token]);
  const guard = useOwnerGuard(owner, currentOwner, 'Your signed-in account changed. Reopen the register.');
  const accountGuard = useOwnerGuard(owner, accountOwner, 'Your signed-in account changed. Reopen the register.');
  const classes = useRegisterClasses(owner, accountGuard, orderSubmissionSession, available);
  const appointments = useOwnAppointments(owner, accountGuard, { session: orderSubmissionSession });
  const listed = classes.data?.find((item) => item.uuid === token);
  const companyMatches = listed?.companyUuid === company;
  const appointment =
    companyMatches && appointments.data ? appointmentForRegisterStep(appointments.data, company, 'prepare') : undefined;
  const registers = useRegisters(owner, companyMatches ? [token] : [], guard, orderSubmissionSession, available);
  const register = registers.data?.[0];
  const members = usePeople(owner, token, guard, available && !!appointment, orderSubmissionSession);
  const busy = classes.isFetching || appointments.isFetching || registers.isFetching || members.isFetching;
  const stale = classes.isError || appointments.isError || registers.isError || members.isError;
  const supported = !!register?.initialized;
  const fresh =
    available &&
    !busy &&
    !stale &&
    classes.isSuccess &&
    appointments.isSuccess &&
    registers.isSuccess &&
    members.isSuccess &&
    companyMatches &&
    !!appointment &&
    supported;
  const [context, setContext] = useState<{
    listed: NonNullable<typeof listed>;
    appointment: NonNullable<typeof appointment>;
    members: NonNullable<typeof members.data>;
  } | null>(null);
  if (
    fresh &&
    listed &&
    appointment &&
    members.data &&
    (!context ||
      (context.appointment.uuid === appointment.uuid &&
        (context.listed !== listed || context.members !== members.data)))
  )
    setContext({ listed, appointment: context?.appointment ?? appointment, members: members.data });
  const live = useRef({ ready: false, appointment: '' });
  useLayoutEffect(() => {
    live.current = {
      ready: fresh,
      appointment: appointment?.uuid ?? '',
    };
  });
  const expectedAppointment = context?.appointment.uuid;
  const formGuard = useMemo(
    () => () => {
      guard();
      if (!live.current.ready || live.current.appointment !== expectedAppointment)
        throw new Error('Your preparation appointment changed. Reopen this form.');
    },
    [guard, expectedAppointment],
  );
  const formReady = fresh && appointment?.uuid === context?.appointment.uuid;
  const retry = () => {
    void classes.refetch();
    void appointments.refetch();
    if (companyMatches && available) void registers.refetch();
    if (appointment && available) void members.refetch();
  };
  const cancel = () => {
    const params = { company, token };
    Keyboard.dismiss();
    const routes = navigation.getState()?.routes;
    if (routes?.at(-2)?.name === 'Shareholders' || routes?.at(-2)?.name === 'Shareholder') navigation.goBack();
    else if (routes?.some(({ name }) => name === 'TransferShares')) navigation.popTo('TransferShares', params);
    else navigation.replace('TransferShares', params);
  };
  const failure = (
    <LoadError retry={retry} busy={busy}>
      The register or your appointments could not be loaded.
    </LoadError>
  );
  let status: ReactNode;
  if (stale) status = failure;
  else if (!classes.data || !appointments.data || busy) status = <Loading>Loading the register…</Loading>;
  else if (!listed || !companyMatches)
    status = <Text style={look.muted}>This share class is not in a register you can read.</Text>;
  else if (!appointment) status = <Text style={look.muted}>{COPY.READ_ONLY_NOTE}</Text>;
  else if (!register || !members.data) status = <Loading>Loading the register…</Loading>;
  else if (!supported) status = <Text style={look.muted}>This transfer requires an opened register.</Text>;
  else if (context && appointment.uuid !== context.appointment.uuid)
    status = <Text style={look.muted}>Your preparation appointment changed. Reopen this form.</Text>;
  return (
    <Page
      testID="transfer-preparation-scroll"
      title={TITLE}
      held={held}
      available={available}
      unavailable={<RegisterAccess owner={owner} />}
      lede={formReady && listed ? `${listed.name} (${listed.symbol})` : undefined}
    >
      {!formReady && status}
      {context && (
        <View
          style={!formReady && look.hidden}
          accessibilityElementsHidden={!formReady}
          importantForAccessibility={formReady ? 'auto' : 'no-hide-descendants'}
        >
          <Section title="Non-paid transfer">
            <TransferForm
              owner={owner}
              guard={formGuard}
              company={company}
              token={token}
              classLabel={`${context.listed.name} (${context.listed.symbol})`}
              people={peopleFrom(context.members)}
              appointment={context.appointment}
              blocked={!formReady}
              onRefused={retry}
              initialFrom={fromMember}
              initialTo={toMember}
              onHeldChange={setHeld}
              onCancel={cancel}
              prepared={!!prepared}
              onPrepared={setPrepared}
            />
          </Section>
        </View>
      )}
    </Page>
  );
}
