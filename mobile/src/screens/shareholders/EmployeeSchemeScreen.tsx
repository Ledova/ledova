import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { RefreshControl, Text, View } from 'react-native';
import { useNavigation, usePreventRemove } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import {
  DESTINATIONS,
  REGISTER_AWARD_COPY as COPY,
  allPeopleKey,
  appointmentForRegisterStep,
  awardsKey,
  companyAwardsKey,
  formatDate,
  awardSummary,
  hasCurrentRegisterReadAuthority,
  ownAppointmentsKey,
  peopleFrom,
  registerKey,
  useOwnAppointments,
  usePeople,
  useRegisterAwards,
  useSubmissionOwner,
  type OrderSubmissionOwner,
  type OwnCompanyAppointment,
  type TokenHoldersResponse,
} from '@ledova/shared';
import { AccountCheck } from '../../components/AccountCheck';
import { CompanyContextNotice } from '../../components/CompanyContextNotice';
import { FilterPopover } from '../../components/FilterPopover';
import { Action, Actions, LinkRow, LoadError, Loading, Rows, Section } from '../../components/Ledger';
import { Page } from '../../components/Page';
import { SelectField } from '../../components/SelectField';
import { useAppTheme } from '../../contexts';
import { useCompanyRegisters } from '../../hooks/useCompanyRegisters';
import { useCompanyPageScope } from '../../hooks/useCompanyPageScope';
import { RegisterAccess } from '../../components/RegisterAccess';
import type { SignedInStackParamList } from '../../navigation/SignedInNavigator';
import { orderSubmissionSession } from '../../services/orderSubmissions';
import { AwardForm } from './AwardForms';
import { useShareholderStyles } from './useShareholderStyles';

const TITLE = DESTINATIONS.companyRegister.views.awards;
const LEDE = 'Record employee entitlements and vesting. Shares are issued through a separate company decision.';

export function EmployeeSchemeScreen() {
  const { owner, boundary } = useSubmissionOwner(orderSubmissionSession);
  const { scope, choosing, directory } = useCompanyPageScope(owner, boundary.get);
  if (owner && scope.scope)
    return (
      <CompanyScheme
        key={`${owner.userUuid}/${owner.ownerAccountUuid}/${orderSubmissionSession.getEpoch()}/${scope.scope}`}
        owner={owner}
        currentOwner={boundary.get}
        company={scope.scope}
        available={scope.available}
      />
    );
  return (
    <Page testID="employee-scheme-scroll" title={TITLE} lede={LEDE}>
      {!owner ? (
        <AccountCheck />
      ) : directory.hasError ? (
        <LoadError retry={directory.retry} busy={directory.isRefreshing}>
          Your company access could not be confirmed.
        </LoadError>
      ) : choosing ? (
        <Loading>Loading the register…</Loading>
      ) : (
        <CompanyContextNotice />
      )}
    </Page>
  );
}

function CompanyScheme({
  owner,
  currentOwner,
  available,
  company,
}: {
  owner: OrderSubmissionOwner;
  currentOwner: () => OrderSubmissionOwner | null;
  available: boolean;
  company: string;
}) {
  const theme = useAppTheme();
  const source = useCompanyRegisters(owner, currentOwner, company, TITLE, available);
  const [chosen, setChosen] = useState('');
  const [editing, setEditing] = useState(false);
  const [held, setHeld] = useState(false);
  usePreventRemove(held, () => {});
  const [refreshing, setRefreshing] = useState(false);
  const refreshAwards = useRef<() => Promise<unknown>>(async () => undefined);
  const registers = source.registers ?? [];
  const register = registers.find(({ token }) => token.uuid === chosen);
  const look = useShareholderStyles();
  return (
    <Page
      testID="employee-scheme-scroll"
      title={TITLE}
      lede={LEDE}
      available={available && source.sourceReady}
      unavailable={
        !available ? (
          <RegisterAccess owner={owner} />
        ) : source.accountError ? (
          <LoadError retry={source.retryAccount} busy={source.isRefreshing}>
            Your account could not be loaded.
          </LoadError>
        ) : source.hasError || source.invalid ? (
          <LoadError retry={source.retry} busy={source.isRefreshing}>
            The register could not be loaded.
          </LoadError>
        ) : (
          <Loading>Loading the register…</Loading>
        )
      }
      titleAction={
        available && source.sourceReady && registers.length > 1 ? (
          <FilterPopover active={!!register}>
            {(close) => (
              <SelectField
                label="Share class"
                options={[
                  { value: '', label: 'All share classes' },
                  ...registers.map(({ token }) => ({
                    value: token.uuid,
                    label: `${token.name} · ${token.symbol}`,
                  })),
                ]}
                value={register?.token.uuid ?? ''}
                disabled={editing || held}
                onChange={(token) => {
                  if (editing || held) return;
                  close();
                  setChosen(token);
                }}
              />
            )}
          </FilterPopover>
        ) : undefined
      }
      refreshControl={
        <RefreshControl
          testID="employee-scheme-refresh"
          refreshing={refreshing}
          tintColor={theme.colors.interactive.active}
          onRefresh={() => {
            if (!available || refreshing || editing || held) return;
            setRefreshing(true);
            void Promise.all([source.retry(), refreshAwards.current()]).finally(() => setRefreshing(false));
          }}
        />
      }
    >
      {source.accountError ? (
        <LoadError retry={source.retryAccount} busy={source.isRefreshing}>
          Your account could not be loaded.
        </LoadError>
      ) : source.hasError ? (
        <LoadError retry={source.retry} busy={source.isRefreshing}>
          The register could not be loaded.
        </LoadError>
      ) : !source.sourceReady && !registers.length ? (
        <Loading>Loading the register…</Loading>
      ) : null}
      {source.sourceReady && !registers.length && <Text style={look.muted}>No share classes yet.</Text>}
      {registers.length > 0 && (
        <ClassAwards
          key={register?.token.uuid ?? (registers.length === 1 ? registers[0].token.uuid : 'all')}
          owner={owner}
          company={company}
          registers={register ? [register] : registers}
          guard={source.guard}
          accountGuard={source.accountGuard}
          sourceReady={source.sourceReady}
          refreshRef={refreshAwards}
          onPrepareClass={setChosen}
          onEditingChange={setEditing}
          onHeldChange={setHeld}
        />
      )}
    </Page>
  );
}

function ClassAwards({
  owner,
  company,
  registers,
  guard,
  accountGuard,
  sourceReady,
  refreshRef,
  onPrepareClass,
  onEditingChange,
  onHeldChange,
}: {
  owner: OrderSubmissionOwner;
  company: string;
  registers: TokenHoldersResponse[];
  guard: () => void;
  accountGuard: () => void;
  sourceReady: boolean;
  refreshRef: RefObject<() => Promise<unknown>>;
  onPrepareClass: (token: string) => void;
  onEditingChange: (editing: boolean) => void;
  onHeldChange: (held: boolean) => void;
}) {
  const client = useQueryClient();
  const look = useShareholderStyles();
  const navigation = useNavigation<NativeStackNavigationProp<SignedInStackParamList>>();
  const [formAppointment, setFormAppointment] = useState<OwnCompanyAppointment | null>(null);
  const editing = !!formAppointment;
  const [formHeld, setFormHeld] = useState(false);
  const live = useRef(true);
  const latestAppointments = useRef<OwnCompanyAppointment[]>([]);
  const appointments = useOwnAppointments(owner, accountGuard, { session: orderSubmissionSession });
  const readable = hasCurrentRegisterReadAuthority(appointments.isSuccess ? appointments.data : [], company);
  useLayoutEffect(() => {
    latestAppointments.current = appointments.isSuccess ? appointments.data : [];
  }, [appointments.isSuccess, appointments.data]);
  useLayoutEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  const check = useMemo(
    () => () => {
      guard();
      if (!live.current) throw new Error('This award section is no longer open.');
      if (!hasCurrentRegisterReadAuthority(latestAppointments.current, company))
        throw new Error('A current company register appointment is required.');
    },
    [guard, company],
  );
  const register = registers.length === 1 ? registers[0] : undefined;
  const token = register?.token.uuid ?? '';
  const classes = new Map(registers.map(({ token }) => [token.uuid, token.symbol]));
  const awards = useRegisterAwards(
    owner,
    company,
    [...classes.keys()],
    check,
    readable && sourceReady,
    orderSubmissionSession,
  );
  const appointment =
    readable && appointments.isSuccess ? appointmentForRegisterStep(appointments.data, company, 'prepare') : undefined;
  const supported = !!register?.initialized;
  const members = usePeople(
    owner,
    token,
    check,
    sourceReady && editing && !!appointment && supported,
    orderSubmissionSession,
  );
  const blocked =
    !readable || !sourceReady || awards.isFetching || awards.isError || appointments.isFetching || appointments.isError;
  const visible =
    readable &&
    sourceReady &&
    !awards.isFetching &&
    !awards.isError &&
    !appointments.isFetching &&
    !appointments.isError;
  useEffect(() => {
    onEditingChange(editing);
  }, [onEditingChange, editing]);
  useEffect(() => {
    onHeldChange(formHeld);
  }, [onHeldChange, formHeld]);
  useEffect(
    () => () => {
      onEditingChange(false);
      onHeldChange(false);
    },
    [onEditingChange, onHeldChange],
  );
  const refresh = async (throwOnError = false) => {
    await appointments.refetch({ cancelRefetch: false, throwOnError });
    guard();
    const current = client.getQueryState<OwnCompanyAppointment[]>(ownAppointmentsKey(owner));
    latestAppointments.current = current?.status === 'success' ? (current.data ?? []) : [];
    if (
      current?.status !== 'success' ||
      current.fetchStatus !== 'idle' ||
      !hasCurrentRegisterReadAuthority(current.data ?? [], company)
    )
      return;
    await awards.refetch({ cancelRefetch: false, throwOnError });
    check();
    await Promise.all([
      token && client.invalidateQueries({ queryKey: companyAwardsKey(owner, company) }),
      token &&
        client.invalidateQueries({
          queryKey: awardsKey(owner, token),
          predicate: ({ queryKey }) => queryKey.length > awardsKey(owner, token).length,
        }),
      client.invalidateQueries({ queryKey: allPeopleKey(owner) }),
      client.invalidateQueries({ queryKey: [...registerKey(owner), 'invitation-awards', company] }),
      client.invalidateQueries({ queryKey: [...registerKey(owner), 'member-awards', company] }),
    ]);
  };
  useLayoutEffect(() => {
    refreshRef.current = () => refresh().catch(() => undefined);
  });
  const status = (
    <>
      {appointments.isError && (
        <LoadError retry={() => appointments.refetch()} busy={appointments.isFetching}>
          Your appointments could not be loaded.
        </LoadError>
      )}
      {appointments.isSuccess && readable && !appointment && <Text style={look.muted}>{COPY.READ_ONLY_NOTE}</Text>}
      {appointments.isError ? null : !appointments.isSuccess ||
        (readable && (awards.isPending || awards.isFetching || appointments.isFetching)) ? (
        <Loading>Loading employee awards…</Loading>
      ) : !readable ? (
        <Text style={look.muted}>A current company register appointment is required to read employee awards.</Text>
      ) : null}
      {awards.isError && (
        <LoadError retry={() => refresh()} busy={awards.isFetching || appointments.isFetching}>
          Employee awards could not be loaded.
        </LoadError>
      )}
    </>
  );
  const className = register ? `${register.token.name} · ${register.token.symbol}` : 'All share classes';
  return (
    <>
      <Section title={editing ? COPY.PREPARE : sourceReady && readable ? className : COPY.TITLE}>
        {editing && sourceReady && readable && <Text style={look.muted}>{className}</Text>}
        {status}
        {!register && appointment && visible && <Text style={look.muted}>{COPY.CHOOSE_CLASS}</Text>}
        {!editing && visible && awards.data?.length === 0 && (
          <Text style={look.muted}>{register ? COPY.EMPTY : COPY.COMPANY_EMPTY}</Text>
        )}
        {!editing && visible && !!awards.data?.length && (
          <View accessibilityLabel="Employee awards">
            <Rows>
              {awards.data.map((award) => (
                <LinkRow
                  key={award.uuid}
                  label={register ? award.recipientName : `${award.recipientName} · ${classes.get(award.token)}`}
                  accessibilityLabel={`${award.recipientName} (employee award, ${register ? '' : `${classes.get(award.token)}, `}agreement ${formatDate(award.termsOn)})`}
                  figure={awardSummary(award).figure}
                  onPress={() =>
                    navigation.navigate('EmployeeAward', { company, token: award.token, award: award.uuid })
                  }
                >
                  <Text style={look.small}>{awardSummary(award).facts}</Text>
                </LinkRow>
              ))}
            </Rows>
          </View>
        )}
        {editing && members.isPending && <Loading>Loading retained recipients…</Loading>}
        {editing && members.isError && (
          <LoadError retry={() => members.refetch()} busy={members.isFetching}>
            The retained recipients could not be loaded.
          </LoadError>
        )}
        {formAppointment && (
          <AwardForm
            key={`${company}/${token}/${formAppointment.uuid}`}
            company={company}
            token={token}
            people={peopleFrom(members.data)}
            appointment={formAppointment}
            guard={check}
            blocked={blocked || (!formHeld && (members.isPending || members.isFetching || members.isError))}
            visible={visible && (formHeld || (members.isSuccess && !members.isFetching))}
            canPrepare={
              supported &&
              !!appointmentForRegisterStep(
                appointments.isSuccess ? appointments.data.filter((item) => item.uuid === formAppointment.uuid) : [],
                company,
                'prepare',
              )
            }
            onCancel={() => setFormAppointment(null)}
            onHeldChange={setFormHeld}
            onRecorded={async () => {
              check();
              await refresh(true);
              check();
              setFormHeld(false);
              setFormAppointment(null);
            }}
          />
        )}
      </Section>
      {!editing && appointment && supported && (
        <Actions>
          <Action
            primary
            label={COPY.PREPARE}
            disabled={blocked || formHeld}
            onPress={() => {
              onPrepareClass(token);
              setFormAppointment(appointment);
            }}
          />
        </Actions>
      )}
    </>
  );
}
