import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Text, View, type ViewInstance } from 'react-native';
import { useIsFocused, useNavigation, type NavigationProp, type RouteProp } from '@react-navigation/native';
import { useQueryClient } from '@tanstack/react-query';
import { BuildingsIcon } from 'phosphor-react-native';
import {
  memberLabel,
  ownershipColorIndex,
  ownershipLabel,
  ownershipView,
  ownMemberRecordsKey,
  REGISTER_IMPORT_COPY,
  useCompanyOwnership,
  useRegisterActivity,
  useSubmissionOwner,
  type OwnershipCompany,
  type OwnMemberRecord,
  type useMemberRecords,
} from '@ledova/shared';
import { FilterPopover } from '../../components/FilterPopover';
import { Action, Actions, LinkRow, LoadError, Rows, Section } from '../../components/Ledger';
import { MemberNotice, useMemberRefresh } from '../../components/MemberRecords';
import { Page } from '../../components/Page';
import { Pager } from '../../components/Pager';
import { memberOf, useAppTheme, useMemberRecordsState } from '../../contexts';
import { useCompanyStyles } from '../../hooks/useCompanyStyles';
import { useOwnerGuard, type OwnerProps } from '../../hooks/useOwnerGuard';
import { useRecordFocus } from '../../hooks/useRecordFocus';
import type { SignedInStackParamList } from '../../navigation/SignedInNavigator';
import { orderSubmissionSession } from '../../services/orderSubmissions';
import { CompanyPicker } from './CompanyPicker';
import { ClassDetails, Metrics, OwnershipClasses, OwnershipHolders, OwnRecords, Trail } from './DashboardOwnership';
import { MemberAwards, type AwardFocus } from './MemberAwards';
import { useDashboardStyles } from './useDashboardStyles';

type Read = ReturnType<typeof useMemberRecords>;
type CompanyRead = ReturnType<typeof useCompanyOwnership>;
type Place = { company: string; token: string; page: number };

export function DashboardScreen({ route }: { route: RouteProp<SignedInStackParamList, 'Dashboard'> }) {
  const styles = useCompanyStyles();
  const { read } = useMemberRecordsState();
  const { owner, boundary } = useSubmissionOwner(orderSubmissionSession);
  return owner ? (
    <Dashboard
      key={`${owner.userUuid}/${owner.ownerAccountUuid}/${orderSubmissionSession.getEpoch()}`}
      owner={owner}
      currentOwner={boundary.get}
      read={read}
      route={route}
    />
  ) : (
    <Page testID="dashboard-scroll" title="Dashboard">
      <MemberNotice read={read} />
      <Text style={styles.muted}>Check your signed-in account before opening your holdings.</Text>
    </Page>
  );
}

function Dashboard({
  owner,
  currentOwner,
  read,
  route,
}: OwnerProps & { read: Read; route: RouteProp<SignedInStackParamList, 'Dashboard'> }) {
  const styles = useCompanyStyles();
  const theme = useAppTheme();
  const navigation = useNavigation<NavigationProp<SignedInStackParamList>>();
  const { directory, companies, company, member, selectCompany } = useMemberRecordsState();
  const [place, setPlace] = useState<Place | null>(null);
  const { page: scroll, content, focusRecord } = useRecordFocus();
  const [awardFocus, setAwardFocus] = useState<AwardFocus>();
  const client = useQueryClient();
  const focused = useIsFocused();
  const opened = route.params?.record;
  const openedAward = route.params?.award;
  const opening = opened !== undefined || openedAward !== undefined;
  const [checked, setChecked] = useState<typeof route.params>();
  const pending = opening && route.params !== checked;
  const held = read.busy || !!read.retry;
  useEffect(() => {
    if (!pending || !focused || held || !read.owner) return;
    read.select('');
    let live = true;
    void client
      .refetchQueries({
        queryKey: ownMemberRecordsKey(owner, orderSubmissionSession.getEpoch()),
        exact: true,
      })
      .then(() => {
        if (live) setChecked(route.params);
      });
    return () => {
      live = false;
    };
  }, [pending, focused, held, read.owner, owner, client, route.params]);
  const target =
    opened && !pending && read.listReady ? directory.members.find((row) => row.uuid === opened) : undefined;
  const award = target?.awards.find((item) => item.uuid === openedAward);
  const unavailable = !target || (openedAward !== undefined && !award);
  const closeLink = () => navigation.setParams({ record: undefined, award: undefined });
  useEffect(() => {
    if (!focused || unavailable || !selectCompany(target.company.uuid)) return;
    const token = award?.token;
    const next =
      token && ownershipView(undefined, target)?.classes.some((row) => row.uuid === token)
        ? { company: target.company.uuid, token, page: 1 }
        : null;
    setPlace((current) => (current?.company === next?.company && current?.token === next?.token ? current : next));
    setAwardFocus(
      award
        ? {
            uuid: award.uuid,
            show: (item) => {
              focusRecord(item);
              setAwardFocus(undefined);
            },
          }
        : undefined,
    );
    closeLink();
  }, [focused, unavailable, target, award, selectCompany, focusRecord]);
  const chosen = place && place.company === company?.uuid ? place : null;
  const selectedToken = chosen?.token;
  const overviewOffset = useRef(0);
  useLayoutEffect(() => {
    overviewOffset.current = 0;
  }, [company?.uuid]);
  useLayoutEffect(() => {
    scroll.current?.scrollTo({ y: selectedToken ? 0 : overviewOffset.current, animated: false });
  }, [company?.uuid, selectedToken]);
  const current =
    directory.owner?.userUuid === owner.userUuid &&
    directory.owner?.ownerAccountUuid === owner.ownerAccountUuid &&
    !directory.hasError &&
    !directory.isLoading;
  const guard = useOwnerGuard(owner, currentOwner, 'Your signed-in account changed. Reopen your dashboard.');
  const ownership = useCompanyOwnership(
    owner,
    guard,
    company?.uuid ?? '',
    current && !opening && !!company?.canReadRegister,
    {
      token: chosen?.token ?? '',
      page: chosen?.page ?? 1,
      toFirstPage: () => setPlace((value) => value && { ...value, page: 1 }),
    },
    orderSubmissionSession,
  );
  const attention = useRegisterActivity(
    owner,
    company?.uuid ?? '',
    ownership.overview.data?.classes ?? [],
    guard,
    focused &&
      !opening &&
      current &&
      !!company?.canReadRegister &&
      !directory.isRefreshing &&
      !ownership.scopeError &&
      ownership.classes.isSuccess &&
      !ownership.classes.isFetching &&
      ownership.overview.isSuccess &&
      !ownership.overview.isFetching &&
      !!ownership.overview.data.classes.length,
    true,
    orderSubmissionSession,
  );
  const officer = !!company && (company.canReadRegister || company.memberUuids.length === 0);
  const retry = () => Promise.all([directory.retry(), ...(company?.canReadRegister ? [ownership.recover()] : [])]);
  const refresh = useMemberRefresh(read, 'dashboard-refresh', async () => {
    await read.refresh();
    if (officer) await retry();
  });
  const canSwitch = !opening && current && company && companies.length > 1;
  const choose = (token: string | null) =>
    setPlace(token && company ? { company: company.uuid, token, page: 1 } : null);
  return (
    <Page
      testID="dashboard-scroll"
      title="Dashboard"
      ref={scroll}
      innerViewRef={content}
      onScroll={(event) => {
        if (!chosen) overviewOffset.current = event.nativeEvent.contentOffset.y;
      }}
      lede={canSwitch ? company.name : undefined}
      titleAction={
        canSwitch ? (
          <FilterPopover
            label="Switch company"
            closeLabel="Close the company switcher"
            icon={<BuildingsIcon size={theme.icon.sizes.md} color={theme.colors.text.primary} />}
          >
            {(close) => (
              <CompanyPicker
                companies={companies}
                current={company.uuid}
                onChoose={(uuid) => {
                  if (uuid !== company.uuid) {
                    if (!selectCompany(uuid)) return;
                    setPlace(null);
                  }
                  close();
                }}
              />
            )}
          </FilterPopover>
        ) : undefined
      }
      refreshControl={refresh}
    >
      <MemberNotice read={read} />
      {directory.hasError ? (
        <LoadError retry={directory.retry} busy={directory.isRefreshing}>
          Your ownership records could not be loaded.
        </LoadError>
      ) : !current ? (
        <Text style={styles.muted}>Loading the register…</Text>
      ) : opening ? (
        held || (!pending && read.listReady && unavailable) ? (
          <Section title="Records unavailable">
            <Text accessibilityRole="alert" style={styles.muted}>
              {held
                ? 'Finish your pending request before opening these records.'
                : 'This link is no longer available to your account.'}
            </Text>
            <Actions>
              <Action label="Back to overview" onPress={closeLink} />
            </Actions>
          </Section>
        ) : (
          <Text style={styles.muted}>Loading your records…</Text>
        )
      ) : companies.length === 0 ? (
        !read.error && (
          <Section title="Your companies">
            <Text style={styles.muted}>
              No company relationships yet. Open an invitation email from your company to access your shares or employee
              awards.
            </Text>
            <Actions>
              <Action label="Accept invitation" primary onPress={() => navigation.navigate('Invitation')} />
            </Actions>
          </Section>
        )
      ) : !company ? (
        <Text style={styles.muted}>Loading the register…</Text>
      ) : officer ? (
        <CompanyRegister
          key={company.uuid}
          company={company}
          record={memberOf(company, directory.members)}
          awardFocus={awardFocus}
          ownership={ownership}
          decisions={attention.rows.length}
          chosen={chosen}
          onChoose={choose}
          onPage={(page) => setPlace((value) => value && { ...value, page })}
          retry={retry}
          busy={directory.isRefreshing}
        />
      ) : !read.owner ? (
        <Text style={styles.muted}>Check your signed-in account before opening your holdings.</Text>
      ) : read.loading || (!read.listReady && !read.error) ? (
        <Text style={styles.muted}>Loading the register…</Text>
      ) : read.readFailed ? (
        <Actions>
          <Action label="Try again" disabled={read.busy} onPress={() => void read.refresh()} />
        </Actions>
      ) : member ? (
        <CompanyOwnership
          key={member.uuid}
          company={member}
          chosen={chosen?.token ?? null}
          awardFocus={awardFocus}
          onChoose={choose}
        />
      ) : (
        <Text style={styles.muted}>Loading the register…</Text>
      )}
    </Page>
  );
}

function CompanyRegister({
  company,
  record,
  awardFocus,
  ownership,
  decisions,
  chosen,
  onChoose,
  onPage,
  retry,
  busy,
}: {
  company: OwnershipCompany;
  record: OwnMemberRecord | undefined;
  awardFocus?: AwardFocus;
  ownership: CompanyRead;
  decisions: number;
  chosen: Place | null;
  onChoose: (token: string | null) => void;
  onPage: (page: number) => void;
  retry: () => unknown;
  busy: boolean;
}) {
  const styles = useCompanyStyles();
  const look = useDashboardStyles();
  const theme = useAppTheme();
  const navigation = useNavigation<NavigationProp<SignedInStackParamList>>();
  const registerReady =
    !company.canReadRegister ||
    (ownership.classes.isSuccess &&
      !ownership.classes.isFetching &&
      ownership.overview.isSuccess &&
      !ownership.overview.isFetching);
  const summary = registerReady && company.canReadRegister ? ownership.overview.data : undefined;
  const view = useMemo(() => ownershipView(summary, record), [summary, record]);
  const registered = !!summary?.classes.some(({ initialized }) => initialized);
  const ledgerPending = registerReady && company.canReadRegister && !registered;
  const awaitingLedger = ledgerPending && !record;
  const failed =
    company.canReadRegister && (ownership.classes.isError || ownership.overview.isError || ownership.scopeError);
  const selected = view?.classes.find(({ uuid }) => uuid === chosen?.token);
  const { holders } = ownership;
  const holdersTop = useRef<ViewInstance>(null);
  const overview = !chosen || awaitingLedger;
  return (
    <>
      {chosen && !awaitingLedger && <Trail symbol={selected?.symbol} onBack={() => onChoose(null)} />}
      <View style={look.cards}>
        {failed ? (
          <LoadError retry={retry} busy={busy}>
            Your ownership records could not be loaded.
          </LoadError>
        ) : !registerReady ? (
          <Section title="Ownership overview">
            <Text style={styles.muted}>Loading the register…</Text>
          </Section>
        ) : (
          <>
            {company.canManage && ledgerPending && overview && (
              <GettingStarted hasClasses={!!summary?.classes.length} />
            )}
            {overview && decisions > 0 && (
              <Section title="Needs attention">
                <LinkRow
                  label={decisions === 1 ? '1 decision to review' : `${decisions} decisions to review`}
                  onPress={() => navigation.navigate('Activity', { company: company.uuid, attention: true })}
                />
              </Section>
            )}
            {awaitingLedger ? (
              !company.canManage && (
                <Section title="Ownership overview">
                  <Text style={styles.muted}>{REGISTER_IMPORT_COPY.LEDGER_PENDING}</Text>
                </Section>
              )
            ) : view ? (
              <>
                {!chosen ? (
                  <Section title="Ownership overview" subtitle={ownershipLabel(company, record)}>
                    <Metrics view={view} member={!!record} />
                    <OwnershipClasses view={view} onChoose={onChoose} />
                  </Section>
                ) : (
                  <ClassDetails view={view} record={record} chosen={selected}>
                    {selected &&
                      (!selected.initialized ? (
                        <Text style={styles.muted}>
                          Current ownership is not available for this class. Its ledger must be opened and its figures
                          confirmed.
                        </Text>
                      ) : (
                        <>
                          <View
                            ref={holdersTop}
                            style={look.holdersArea}
                            accessibilityState={{ busy: holders.isFetching }}
                          >
                            {holders.isError && !holders.isFetching ? (
                              <LoadError retry={() => holders.refetch()}>
                                The class’s shareholders could not be confirmed.
                              </LoadError>
                            ) : !holders.data || holders.isFetching ? (
                              <Text style={look.loading}>Loading shareholders…</Text>
                            ) : holders.data.count === 0 ? (
                              <Text style={styles.muted}>No current shareholders yet.</Text>
                            ) : (
                              <OwnershipHolders
                                holders={holders.data}
                                name={selected.name}
                                symbol={selected.symbol}
                                color={theme.colors.chart[ownershipColorIndex(view.classes, selected.uuid)]}
                              />
                            )}
                          </View>
                          {!!holders.data && !(holders.isError && !holders.isFetching) && (
                            <Pager
                              label="Class shareholders"
                              page={chosen.page}
                              count={holders.data.count}
                              noun={['shareholder', 'shareholders']}
                              onPage={onPage}
                              top={holdersTop}
                            />
                          )}
                        </>
                      ))}
                    {selected && company.canReadRegister && (
                      <Rows>
                        <LinkRow
                          label="Class details"
                          accessibilityLabel={`Class details (${selected.name})`}
                          onPress={() =>
                            navigation.navigate('ShareClass', { company: company.uuid, token: selected.uuid })
                          }
                        />
                      </Rows>
                    )}
                  </ClassDetails>
                )}
              </>
            ) : (
              <Section title="Ownership overview">
                <Text accessibilityRole="alert" style={styles.muted}>
                  The current ownership figures could not be confirmed.
                </Text>
              </Section>
            )}
            {record && (
              <MemberAwards record={record} classes={view?.classes} token={chosen?.token ?? null} focus={awardFocus} />
            )}
          </>
        )}
      </View>
    </>
  );
}

function GettingStarted({ hasClasses }: { hasClasses: boolean }) {
  const styles = useCompanyStyles();
  const navigation = useNavigation<NavigationProp<SignedInStackParamList>>();
  return (
    <Section title="Getting started">
      <Text style={styles.muted}>
        {hasClasses ? REGISTER_IMPORT_COPY.RESUME_NOTE : REGISTER_IMPORT_COPY.SETUP_NOTE}
      </Text>
      <Actions>
        <Action
          label={hasClasses ? REGISTER_IMPORT_COPY.RESUME : REGISTER_IMPORT_COPY.START}
          primary
          onPress={() => navigation.navigate('Ledger')}
        />
      </Actions>
    </Section>
  );
}

function CompanyOwnership({
  company,
  chosen,
  awardFocus,
  onChoose,
}: {
  company: OwnMemberRecord;
  chosen: string | null;
  awardFocus?: AwardFocus;
  onChoose: (token: string | null) => void;
}) {
  const styles = useCompanyStyles();
  const view = useMemo(() => ownershipView(undefined, company), [company]);
  const chosenClass = view?.classes.find((row) => row.uuid === chosen);
  return (
    <>
      {chosen && <Trail symbol={chosenClass?.symbol} onBack={() => onChoose(null)} />}
      {view ? (
        <>
          {!chosen ? (
            <Section title="Ownership overview" subtitle={memberLabel(company)}>
              <Metrics view={view} member />
              <OwnershipClasses view={view} onChoose={onChoose} />
            </Section>
          ) : (
            <ClassDetails view={view} record={company} chosen={chosenClass}>
              {chosenClass && <OwnRecords record={company} chosen={chosenClass} />}
            </ClassDetails>
          )}
        </>
      ) : (
        <Section title="Ownership overview">
          <Text accessibilityRole="alert" style={styles.muted}>
            The current ownership figures could not be confirmed.
          </Text>
        </Section>
      )}
      <MemberAwards record={company} classes={view?.classes} token={chosen} focus={awardFocus} />
    </>
  );
}
