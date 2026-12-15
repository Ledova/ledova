import { WorkspaceLinks } from '../../components/WorkspaceLinks';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, RefreshControl, Text, View, type ScrollViewInstance } from 'react-native';
import { useNavigation, type NavigationProp, type RouteProp, usePreventRemove } from '@react-navigation/native';
import { useQueryClient } from '@tanstack/react-query';
import {
  formatDate,
  formatDateTime,
  issuedInvitationDates,
  scopeFacts,
  scopeLabels,
  ownAppointmentsKey,
  USER_PREFERENCES_QUERY_KEY,
  useCompanyTeam,
  useSubmissionOwner,
  useUserPreferences,
  type OrderSubmissionOwner,
  type OwnCompanyAppointment,
} from '@ledova/shared';
import { AccountCheck } from '../../components/AccountCheck';
import { CustomModal } from '../../components/modal';
import { CompanyContextNotice } from '../../components/CompanyContextNotice';
import { Action, Actions, FormActions, LoadError, Loading, Rows, Section } from '../../components/Ledger';
import { Page } from '../../components/Page';
import { RegisterAccess } from '../../components/RegisterAccess';
import { SelectField } from '../../components/SelectField';
import { useAppTheme, useMemberRecordsState } from '../../contexts';
import { useCompanyStyles } from '../../hooks/useCompanyStyles';
import type { SignedInStackParamList } from '../../navigation/SignedInNavigator';
import { orderSubmissionSession } from '../../services/orderSubmissions';
import { useRetainedScope } from '../../hooks/useRetainedScope';
import { AppointmentRecord, RevokeAppointmentModal, useTeamStyles } from './Appointments';
import { AcceptInvitationForm, TeamInvitationForm } from './TeamForms';

const LEDE = 'Manage company appointments and invitations.';

export function TeamScreen({ route }: { route?: RouteProp<SignedInStackParamList, 'Team'> }) {
  return route?.params?.accept ? (
    <InvitationTask fromAccount={route.params.fromAccount} />
  ) : (
    <CompanyTeam autoAccept={route?.params?.accept !== false} />
  );
}

function InvitationTask({ fromAccount }: { fromAccount?: boolean }) {
  const navigation = useNavigation<NavigationProp<SignedInStackParamList, 'Team'>>();
  const { owner, boundary } = useSubmissionOwner(orderSubmissionSession);
  return owner ? (
    <OwnInvitationTask
      key={`${owner.userUuid}/${owner.ownerAccountUuid}/${orderSubmissionSession.getEpoch()}`}
      owner={owner}
      currentOwner={boundary.get}
      onClose={() => (fromAccount ? navigation.goBack() : navigation.setParams({ accept: false }))}
    />
  ) : (
    <Page testID="team-scroll" title="Officer invitation">
      <AccountCheck />
    </Page>
  );
}

function OwnInvitationTask({
  owner,
  currentOwner,
  onClose,
}: {
  owner: OrderSubmissionOwner;
  currentOwner: () => OrderSubmissionOwner | null;
  onClose: () => void;
}) {
  const preferences = useUserPreferences();
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  usePreventRemove(busy, () => {});
  const available = !preferences.isError && !preferences.isFetching;
  const guard = useCallback(() => {
    const current = client.getQueryState(USER_PREFERENCES_QUERY_KEY);
    if (currentOwner() !== owner || current?.status !== 'success' || current.fetchStatus !== 'idle')
      throw new Error('Your signed-in account changed. Reopen company team.');
  }, [client, currentOwner, owner]);
  return (
    <Page
      testID="team-scroll"
      title="Officer invitation"
      held={busy}
      available={available}
      unavailable={<AccountCheck />}
    >
      <Section title="Accept a company invitation">
        <AcceptInvitationForm
          disabled={!available}
          guard={guard}
          onBusy={setBusy}
          onCancel={onClose}
          onRecorded={() => void client.invalidateQueries({ queryKey: ownAppointmentsKey(owner) })}
        />
      </Section>
    </Page>
  );
}

function CompanyTeam({ autoAccept }: { autoAccept: boolean }) {
  const { owner, boundary } = useSubmissionOwner(orderSubmissionSession);
  const preferences = useUserPreferences();
  const { directory, company: selected, companySelection } = useMemberRecordsState();
  const scope = useRetainedScope(
    owner,
    boundary.get,
    selected?.uuid ?? (directory.hasError || directory.isLoading || directory.isRefreshing ? undefined : ''),
    !preferences.isError &&
      !preferences.isFetching &&
      !directory.hasError &&
      !directory.isLoading &&
      !directory.isRefreshing,
    companySelection,
  );
  if (!owner || scope.scope === undefined)
    return (
      <Page testID="team-scroll" title="Team">
        <RegisterAccess owner={owner} />
      </Page>
    );
  return (
    <OwnTeam
      key={`${owner.userUuid}/${owner.ownerAccountUuid}/${orderSubmissionSession.getEpoch()}/${scope.scope}`}
      owner={owner}
      currentOwner={boundary.get}
      available={scope.available}
      companyUuid={scope.scope}
      autoAccept={autoAccept}
    />
  );
}

function OwnTeam({
  owner,
  currentOwner,
  available,
  companyUuid,
  autoAccept,
}: {
  owner: OrderSubmissionOwner;
  currentOwner: () => OrderSubmissionOwner | null;
  available: boolean;
  companyUuid: string;
  autoAccept: boolean;
}) {
  const theme = useAppTheme();
  const styles = useCompanyStyles();
  const look = useTeamStyles();
  const navigation = useNavigation<NavigationProp<SignedInStackParamList, 'Team'>>();
  const { directory, companies, company: selected } = useMemberRecordsState();
  const scroll = useRef<ScrollViewInstance>(null);
  const [task, setTask] = useState<'invite' | null>(null);
  const [draftSource, setDraftSource] = useState<OwnCompanyAppointment | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const teamState = useCompanyTeam({
    owner,
    currentOwner,
    editing: task !== null,
    available,
    company: companyUuid,
    companyName: selected?.uuid === companyUuid ? selected.name : undefined,
    session: orderSubmissionSession,
  });
  const {
    company,
    sourceId,
    setSourceId,
    setFormBusy,
    error,
    confirmation,
    own,
    invitations,
    appointments,
    sources,
    source,
    canAdmin,
    team,
    disabled,
    confirm,
    issueGuard,
    companyName,
    removeInvitation,
    withdrawing,
    canDeleteInvitation,
  } = teamState;
  const [withdrawn, setWithdrawn] = useState<string | null>(null);
  const [started, setStarted] = useState(false);
  useEffect(() => {
    if (!started && available && own.isSuccess && !own.isFetching && !directory.isLoading && !directory.isRefreshing) {
      setStarted(true);
      if (autoAccept && appointments.length === 0 && !companies.some((row) => row.isOwner))
        navigation.setParams({ accept: true });
    }
  }, [
    started,
    available,
    own.isSuccess,
    own.isFetching,
    directory.isLoading,
    directory.isRefreshing,
    appointments.length,
    companies,
    autoAccept,
    navigation,
  ]);
  useEffect(() => {
    if (task) scroll.current?.scrollTo({ y: 0, animated: false });
  }, [task]);
  const endTask = () => {
    if (disabled) return;
    Keyboard.dismiss();
    setStarted(true);
    setTask(null);
  };
  const invitationSource = source ?? (draftSource?.uuid === sourceId ? draftSource : null);
  const sourceReady = available && own.isSuccess && !own.isFetching && !!source;
  const choosing = directory.isLoading || (!selected && companies.length > 0);
  const accountStatus = own.isError ? (
    <LoadError retry={() => own.refetch()} busy={own.isFetching}>
      Your appointments could not be loaded.
    </LoadError>
  ) : own.isPending || own.isFetching ? (
    <Loading>Loading your appointments…</Loading>
  ) : null;
  return (
    <Page
      ref={scroll}
      testID="team-scroll"
      title="Team"
      lede={LEDE}
      links={!task && <WorkspaceLinks current="Team" />}
      available={available}
      unavailable={<RegisterAccess owner={owner} />}
      refreshControl={
        <RefreshControl
          testID="team-refresh"
          refreshing={refreshing}
          tintColor={theme.colors.interactive.active}
          onRefresh={() => {
            if (refreshing || task || disabled || confirmation) return;
            setRefreshing(true);
            void Promise.all([own.refetch(), invitations.refetch(), ...(canAdmin ? [team.refetch()] : [])]).finally(
              () => setRefreshing(false),
            );
          }}
        />
      }
    >
      <View style={[look.stack, !!task && look.hidden]}>
        {own.isError && (
          <LoadError retry={() => own.refetch()} busy={own.isFetching}>
            Your appointments could not be loaded.
          </LoadError>
        )}
        <Section title="Appointments">
          {!companyName &&
            !own.isPending &&
            !own.isFetching &&
            !own.isError &&
            (choosing ? <Loading>Loading company team…</Loading> : <CompanyContextNotice />)}
          {!!company &&
            (own.isFetching ? (
              <Loading>Loading company team…</Loading>
            ) : canAdmin ? (
              team.isPending ? (
                <Loading>Loading company team…</Loading>
              ) : team.isError ? (
                <LoadError retry={() => team.refetch()} busy={team.isFetching}>
                  Company team could not be loaded.
                </LoadError>
              ) : (team.data ?? []).length === 0 ? (
                <Text style={styles.muted}>No company team appointments.</Text>
              ) : (
                <Rows>
                  {(team.data ?? []).map((item) => (
                    <AppointmentRecord
                      key={item.uuid}
                      appointment={item}
                      companyName={companyName}
                      teamRecord
                      disabled={disabled || team.isFetching}
                      onRevoke={() => confirm(item, companyName)}
                    />
                  ))}
                </Rows>
              )
            ) : (
              <Text style={styles.muted}>
                Current personal Manage company information and team authority is required to read or change other
                appointments.
              </Text>
            ))}
        </Section>
        <Section title="Invitations you issued">
          {invitations.isPending ? (
            <Loading>Loading your invitations…</Loading>
          ) : invitations.isError ? (
            <LoadError retry={() => invitations.refetch()} busy={invitations.isFetching}>
              Your invitations could not be loaded.
            </LoadError>
          ) : (invitations.data ?? []).length === 0 ? (
            <Text style={styles.muted}>No invitations yet.</Text>
          ) : (
            <Rows>
              {(invitations.data ?? []).map((item) => (
                <View key={item.uuid} style={look.row}>
                  <Text style={look.title}>{item.companyName}</Text>
                  <Text style={look.small}>{scopeFacts(item.capabilities, item.delegatableCapabilities)}</Text>
                  <Text style={look.small}>{issuedInvitationDates(item)}</Text>
                  {!item.acceptedAt && canDeleteInvitation(item.company) && (
                    <Actions>
                      <Action
                        destructive
                        label="Delete"
                        accessibilityLabel={`Delete invitation (${item.companyName} · ${scopeLabels(item.capabilities)} · ${issuedInvitationDates(item)})`}
                        disabled={disabled}
                        onPress={() => setWithdrawn(item.uuid)}
                      />
                    </Actions>
                  )}
                </View>
              ))}
            </Rows>
          )}
        </Section>
        <Actions>
          <Action
            label="Invite"
            accessibilityLabel="Invite (company user)"
            primary
            disabled={disabled || own.isFetching || own.isError || !company || sources.length === 0}
            onPress={() => {
              const chosen = source ?? (sources.length === 1 ? sources[0] : null);
              setSourceId(chosen?.uuid ?? '');
              setDraftSource(chosen);
              setTask('invite');
            }}
          />
        </Actions>
      </View>
      <View style={[look.stack, !task && look.hidden]}>
        {task === 'invite' && accountStatus}
        <View style={task !== 'invite' && look.hidden}>
          <Section title="Invite a company user">
            <SelectField
              label="Delegating appointment"
              options={[
                { value: '', label: 'Select a current appointment' },
                ...sources.map((item) => ({
                  value: item.uuid,
                  label: `Appointed ${formatDate(item.createdAt)} · ${scopeLabels(item.delegatableCapabilities)}`,
                  reference: formatDateTime(item.createdAt),
                })),
              ]}
              value={sourceId}
              disabled={disabled || own.isFetching}
              onChange={(uuid) => {
                setSourceId(uuid);
                setDraftSource(sources.find((item) => item.uuid === uuid) ?? null);
              }}
            />
            {sources.length === 0 && (
              <Text style={styles.muted}>No current appointment can delegate actions for this company.</Text>
            )}
            {invitationSource ? (
              <View style={!sourceReady && look.hidden}>
                <TeamInvitationForm
                  key={invitationSource.uuid}
                  source={invitationSource}
                  available={invitationSource.delegatableCapabilities.filter((value) => value !== 'admin' || canAdmin)}
                  disabled={disabled || !sourceReady || task !== 'invite'}
                  guard={issueGuard}
                  onBusy={setFormBusy}
                  onCancel={endTask}
                  onRecorded={() => void invitations.refetch()}
                />
              </View>
            ) : null}
            {!sourceReady && (
              <FormActions>
                <Action label="Cancel" disabled={disabled} onPress={endTask} />
              </FormActions>
            )}
          </Section>
        </View>
      </View>
      {!!error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      )}
      <RevokeAppointmentModal team={teamState} available={available} />
      <CustomModal
        visible={available && !!withdrawn}
        title="Delete this invitation?"
        busy={withdrawing}
        onClose={() => setWithdrawn(null)}
        actions={
          <Action
            label={withdrawing ? 'Deleting…' : 'Delete'}
            accessibilityLabel={`${withdrawing ? 'Deleting…' : 'Delete'} (invitation)`}
            destructive
            disabled={withdrawing}
            onPress={() => {
              if (withdrawn) void removeInvitation(withdrawn).finally(() => setWithdrawn(null));
            }}
          />
        }
      >
        <Text style={styles.text}>Its code stops working. This can’t be undone.</Text>
      </CustomModal>
    </Page>
  );
}
