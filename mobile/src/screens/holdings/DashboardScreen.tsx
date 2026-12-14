import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, Text, useWindowDimensions, View, type ScrollViewInstance, type ViewInstance } from 'react-native';
import { useIsFocused, useNavigation, type NavigationProp, type RouteProp } from '@react-navigation/native';
import { BuildingsIcon } from 'phosphor-react-native';
import {
  formatDate,
  formatShareCount,
  ownershipColorIndex,
  ownershipView,
  PERSONAL_OWNERSHIP,
  rankOwnershipClasses,
  REGISTER_IMPORT_COPY,
  sharePercentage,
  useCompanyOwnership,
  useRegisterActivity,
  useSubmissionOwner,
  type ClassOwnershipHolders,
  type OrderSubmissionOwner,
  type OwnershipClass,
  type OwnershipCompany,
  type OwnMemberRecord,
  type useMemberRecords,
} from '@ledova/shared';
import { AwardStatus } from '../../components/AwardStatus';
import { FilterPopover } from '../../components/FilterPopover';
import { Action, Actions, Fact, LinkRow, LoadError, Rows, Section } from '../../components/Ledger';
import { MemberNotice, useMemberRefresh } from '../../components/MemberRecords';
import { Page } from '../../components/Page';
import { Pager } from '../../components/Pager';
import { ShareClassRow } from '../../components/ShareClassRow';
import { memberOf, useAppTheme, useMemberRecordsState, useThemedStyles } from '../../contexts';
import { useCompanyStyles } from '../../hooks/useCompanyStyles';
import type { SignedInStackParamList } from '../../navigation/SignedInNavigator';
import { orderSubmissionSession } from '../../services/orderSubmissions';
import { CompanyPicker } from './CompanyPicker';

type Read = ReturnType<typeof useMemberRecords>;
type Ownership = NonNullable<ReturnType<typeof ownershipView>>;
type CompanyRead = ReturnType<typeof useCompanyOwnership>;
type Place = { company: string; token: string; page: number };

function useDashboardStyles() {
  return useThemedStyles((theme) => ({
    cards: { gap: 20 },
    trail: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, alignItems: 'center' as const, gap: 12 },
    trailLink: {
      minHeight: 44,
      paddingVertical: 12,
      lineHeight: 20,
      fontFamily: theme.fontFamily.regular,
      fontSize: 14,
      color: theme.colors.text.muted,
    },
    trailHere: { fontFamily: theme.fontFamily.medium, fontSize: 14, color: theme.colors.text.primary },
    metrics: {
      flexDirection: 'row' as const,
      flexWrap: 'wrap' as const,
      rowGap: theme.spacing.md,
    },
    classList: { borderTopWidth: 1, borderTopColor: theme.colors.border.subtle },
    metric: { width: '50%' as const, gap: 4 },
    third: { width: '36%' as const },
    last: { width: '28%' as const },
    divider: { paddingLeft: 12, borderLeftWidth: 1, borderLeftColor: theme.colors.border.subtle },
    inline: {
      width: '100%' as const,
      flexDirection: 'row' as const,
      flexWrap: 'wrap' as const,
      alignItems: 'baseline' as const,
      justifyContent: 'space-between' as const,
      columnGap: 12,
    },
    metricLabel: { fontFamily: theme.fontFamily.regular, fontSize: 13, lineHeight: 18, color: theme.colors.text.muted },
    metricValue: {
      fontFamily: theme.fontFamily.medium,
      fontSize: 24,
      fontVariant: ['tabular-nums' as const],
      color: theme.colors.text.primary,
    },
    inlineValue: { fontSize: 17 },
    classSelected: { backgroundColor: theme.colors.surface.tertiary },
    small: { fontFamily: theme.fontFamily.regular, fontSize: 13, lineHeight: 18, color: theme.colors.text.muted },
    holdersArea: { minHeight: 192 },
    loading: {
      paddingVertical: 12,
      fontFamily: theme.fontFamily.regular,
      fontSize: 14,
      lineHeight: 20,
      color: theme.colors.text.muted,
    },
    holder: {
      gap: theme.spacing.sm,
      minHeight: 44,
      paddingHorizontal: 12,
      paddingVertical: theme.spacing.sm,
      borderRadius: theme.borderRadius.md,
    },
    holderName: { fontFamily: theme.fontFamily.medium, fontSize: 14, lineHeight: 20, color: theme.colors.text.primary },
    holderFigures: { flexDirection: 'row' as const, justifyContent: 'space-between' as const, gap: 12 },
    holderFigure: {
      flexShrink: 1,
      fontFamily: theme.fontFamily.regular,
      fontSize: 14,
      lineHeight: 20,
      color: theme.colors.text.primary,
    },
    bar: { height: 12, borderRadius: theme.borderRadius.sm, overflow: 'hidden' as const },
    fill: { height: '100%' as const },
    award: { gap: theme.spacing.smd, paddingVertical: theme.spacing.smd },
    awardTitle: { fontFamily: theme.fontFamily.medium, fontSize: 14, color: theme.colors.text.primary },
    toggle: { paddingVertical: 6, fontFamily: theme.fontFamily.medium, fontSize: 14, color: theme.colors.brand.light },
  }));
}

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
}: {
  owner: OrderSubmissionOwner;
  currentOwner: () => OrderSubmissionOwner | null;
  read: Read;
  route: RouteProp<SignedInStackParamList, 'Dashboard'>;
}) {
  const styles = useCompanyStyles();
  const theme = useAppTheme();
  const navigation = useNavigation<NavigationProp<SignedInStackParamList>>();
  const { directory, companies, company, member, selectCompany } = useMemberRecordsState();
  const [place, setPlace] = useState<Place | null>(null);
  const opened = route.params?.record;
  const openedAward = route.params?.award;
  useEffect(() => {
    if (!opened) return;
    const target = read.records.find((row) => row.uuid === opened);
    if (!target || !selectCompany(target.company.uuid)) return;
    const token = target.awards.find((award) => award.uuid === openedAward)?.token;
    const next =
      token && ownershipView(undefined, target)?.classes.some((row) => row.uuid === token)
        ? { company: target.company.uuid, token, page: 1 }
        : null;
    setPlace((current) => (current?.company === next?.company && current?.token === next?.token ? current : next));
    navigation.setParams({ record: undefined, award: undefined });
  }, [opened, openedAward, read.records, selectCompany, navigation]);
  const chosen = place && place.company === company?.uuid ? place : null;
  const selectedToken = chosen?.token;
  const scroll = useRef<ScrollViewInstance>(null);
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
  const guard = useMemo(
    () => () => {
      if (currentOwner() !== owner) throw new Error('Your signed-in account changed. Reopen your dashboard.');
    },
    [owner, currentOwner],
  );
  const ownership = useCompanyOwnership(
    owner,
    guard,
    company?.uuid ?? '',
    current && !!company?.canReadRegister,
    {
      token: chosen?.token ?? '',
      page: chosen?.page ?? 1,
      toFirstPage: () => setPlace((value) => value && { ...value, page: 1 }),
    },
    orderSubmissionSession,
  );
  const focused = useIsFocused();
  const attention = useRegisterActivity(
    owner,
    company?.uuid ?? '',
    ownership.overview.data?.classes ?? [],
    guard,
    focused &&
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
  const canSwitch = current && company && companies.length > 1;
  const choose = (token: string | null) =>
    setPlace(token && company ? { company: company.uuid, token, page: 1 } : null);
  return (
    <Page
      testID="dashboard-scroll"
      title="Dashboard"
      ref={scroll}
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
        <CompanyOwnership key={member.uuid} company={member} chosen={chosen?.token ?? null} onChoose={choose} />
      ) : (
        <Text style={styles.muted}>Loading the register…</Text>
      )}
    </Page>
  );
}

function Trail({ symbol, onBack }: { symbol: string | undefined; onBack: () => void }) {
  const look = useDashboardStyles();
  return (
    <View accessibilityRole="toolbar" accessibilityLabel="Ownership trail" style={look.trail}>
      <Pressable accessibilityRole="button" onPress={onBack}>
        <Text style={look.trailLink}>Back to overview</Text>
      </Pressable>
      {!!symbol && (
        <>
          <Text accessibilityElementsHidden importantForAccessibility="no" style={look.trailLink}>
            /
          </Text>
          <Text style={look.trailHere}>{symbol}</Text>
        </>
      )}
    </View>
  );
}

function CompanyRegister({
  company,
  record,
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
                  <Section
                    title="Ownership overview"
                    subtitle={[
                      company.canManage ? 'Company administrator' : company.canReadRegister ? 'Company access' : null,
                      record ? 'Member' : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  >
                    <Metrics view={view} own={record ? ownTotal(view) : undefined} />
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
            {record && <MemberAwards record={record} token={chosen?.token ?? null} />}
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

function OwnershipHolders({
  holders,
  name,
  symbol,
  color,
}: {
  holders: ClassOwnershipHolders;
  name: string;
  symbol: string;
  color: string;
}) {
  const look = useDashboardStyles();
  const [selected, setSelected] = useState<string | null>(null);
  return (
    <View accessibilityLabel={`${name} shareholders`}>
      <Rows>
        {holders.results.map((holder) => {
          const holderName = holder.name || 'Unnamed shareholder';
          const shares = formatShareCount(holder.balance);
          const percentage = sharePercentage(holder.balance, holders.issuedSupply);
          const active = selected === holder.member;
          const width =
            holders.issuedSupply === '0' ? 0 : (Number(holder.balance) / Number(holders.issuedSupply)) * 100;
          return (
            <Pressable
              key={holder.member}
              accessibilityRole="button"
              accessibilityLabel={`Highlight ${holderName}’s holding, ${shares} shares, ${percentage} of ${symbol}`}
              accessibilityState={{ selected: active }}
              onPress={() => setSelected(active ? null : holder.member)}
              style={[look.holder, active && look.classSelected]}
            >
              <Text style={look.holderName}>{holderName}</Text>
              <View style={look.holderFigures}>
                <Text style={look.holderFigure}>{shares} shares</Text>
                <Text style={look.holderFigure}>{percentage}</Text>
              </View>
              <View style={look.bar}>
                <View style={[look.fill, { width: `${width}%`, backgroundColor: color, opacity: active ? 1 : 0.8 }]} />
              </View>
            </Pressable>
          );
        })}
      </Rows>
    </View>
  );
}

function ownTotal(view: Ownership) {
  return String(view.classes.reduce((sum, row) => sum + BigInt(row.ownShares ?? '0'), 0n));
}

function CompanyOwnership({
  company,
  chosen,
  onChoose,
}: {
  company: OwnMemberRecord;
  chosen: string | null;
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
            <Section title="Ownership overview" subtitle="Member">
              <Metrics view={view} own={ownTotal(view)} />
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
      <MemberAwards record={company} token={chosen} />
    </>
  );
}

function Metrics({ view, own }: { view: Ownership; own: string | undefined }) {
  const look = useDashboardStyles();
  const styles = useCompanyStyles();
  const figures: [label: string, value: string, shortLabel?: string][] = view.summary
    ? [
        ...(own === undefined ? [] : [['Your shares', formatShareCount(own)] as [string, string]]),
        [
          'Issued shares',
          view.summary.issuedSupply === null ? 'Not complete' : formatShareCount(view.summary.issuedSupply),
        ],
        [
          'Current shareholders',
          view.summary.totalHolders === null ? 'Not complete' : formatShareCount(String(view.summary.totalHolders)),
          'Shareholders',
        ],
        ['Share classes', String(view.summary.classes.length), 'Classes'],
      ]
    : [
        ['Your issued shares', formatShareCount(view.total ?? '0')],
        [
          'Classes held',
          String(view.classes.filter(({ ownShares }) => ownShares !== null && BigInt(ownShares) > 0n).length),
        ],
      ];
  const { width, fontScale } = useWindowDimensions();
  const columns = figures.length === 3 ? 3 : 2;
  const inline =
    width / fontScale < (columns === 3 ? 370 : 320) ||
    figures.some(([, value]) => value.length > (columns === 3 ? 7 : 9));
  const unopened = view.classes.filter(({ initialized }) => !initialized).length;
  return (
    <View accessibilityLabel="Company ownership summary" style={look.metrics}>
      {figures.map(([label, value, shortLabel], index) => (
        <View
          key={label}
          accessible
          accessibilityLabel={`${label}: ${value}`}
          style={[
            look.metric,
            columns === 3 && (index === 2 ? look.last : look.third),
            !inline && index % columns !== 0 && look.divider,
            inline && look.inline,
          ]}
        >
          <Text style={look.metricLabel}>{shortLabel ?? label}</Text>
          <Text style={[look.metricValue, inline && look.inlineValue]}>{value}</Text>
        </View>
      ))}
      {unopened > 0 && (
        <Text style={styles.muted}>
          Company totals are not complete. {unopened}{' '}
          {unopened === 1 ? 'share class still needs' : 'share classes still need'} setup.
        </Text>
      )}
    </View>
  );
}

function OwnershipClasses({ view, onChoose }: { view: Ownership; onChoose: (token: string) => void }) {
  const styles = useCompanyStyles();
  const look = useDashboardStyles();
  const theme = useAppTheme();
  const { classes, total, complete, personalOnly } = view;
  if (!classes.length)
    return (
      <Text style={styles.muted}>
        {personalOnly ? 'Company ownership is unavailable. You hold no issued shares.' : 'No share classes yet.'}
      </Text>
    );
  const shown = complete && total !== null && total !== '0';
  return (
    <>
      <View style={look.classList}>
        <Rows>
          {rankOwnershipClasses(classes).map((row) => {
            const percentage = shown && row.issuedSupply !== null ? sharePercentage(row.issuedSupply, total) : null;
            const proportion = personalOnly && percentage ? `${percentage} ${PERSONAL_OWNERSHIP.basis}` : percentage;
            const held =
              !personalOnly && row.ownShares !== null && BigInt(row.ownShares) > 0n
                ? `You: ${formatShareCount(row.ownShares)}`
                : null;
            return (
              <ShareClassRow
                key={row.uuid}
                name={row.name}
                shares={row.issuedSupply}
                detail={[row.symbol, proportion, held].filter(Boolean).join(' · ')}
                color={theme.colors.chart[ownershipColorIndex(classes, row.uuid)]}
                accessibilityLabel={[
                  `Explore ${row.name} (${row.symbol})`,
                  row.issuedSupply === null
                    ? 'Not recorded'
                    : `${formatShareCount(row.issuedSupply)} ${personalOnly ? 'held by you' : 'issued shares'}`,
                  proportion && `${proportion} ${personalOnly ? 'in this company' : 'of company issued shares'}`,
                  held,
                ]
                  .filter(Boolean)
                  .join(', ')}
                onPress={() => onChoose(row.uuid)}
              />
            );
          })}
        </Rows>
      </View>
      {personalOnly ? (
        <Text style={look.small}>{PERSONAL_OWNERSHIP.note}</Text>
      ) : shown ? (
        <Text style={look.small}>Percentages reflect issued shares, not voting power or value.</Text>
      ) : null}
    </>
  );
}

function ClassDetails({
  view,
  record,
  chosen,
  children,
}: {
  view: Ownership;
  record: OwnMemberRecord | undefined;
  chosen: OwnershipClass | undefined;
  children: ReactNode;
}) {
  const styles = useCompanyStyles();
  if (!chosen)
    return (
      <Section title="Class unavailable">
        <Text style={styles.muted}>This share class is no longer available in the company overview.</Text>
      </Section>
    );
  return (
    <Section title={chosen.name}>
      <Rows>
        <Fact label="Share class">{chosen.symbol}</Fact>
        {!view.personalOnly && (
          <Fact label="Issued shares">
            {chosen.issuedSupply === null ? 'Not recorded' : formatShareCount(chosen.issuedSupply)}
          </Fact>
        )}
        {record && (
          <Fact label="Your shares">
            {chosen.ownShares === null ? 'Not recorded' : formatShareCount(chosen.ownShares)}
          </Fact>
        )}
        {record &&
          !view.personalOnly &&
          chosen.issuedSupply !== null &&
          chosen.issuedSupply !== '0' &&
          chosen.ownShares !== null && (
            <Fact label="Your share of this class">{sharePercentage(chosen.ownShares, chosen.issuedSupply)}</Fact>
          )}
      </Rows>
      {children}
    </Section>
  );
}

function OwnRecords({ record, chosen }: { record: OwnMemberRecord; chosen: OwnershipClass }) {
  const styles = useCompanyStyles();
  const navigation = useNavigation<NavigationProp<SignedInStackParamList>>();
  return (
    <>
      <Text style={styles.muted}>
        Only your own holdings and awards are shown. Other shareholders’ records are private.
      </Text>
      {record.classes.some(({ uuid }) => uuid === chosen.uuid) && (
        <Rows>
          <LinkRow
            label="Certificates"
            onPress={() => navigation.navigate('Certificates', { record: record.uuid, token: chosen.uuid })}
          />
        </Rows>
      )}
    </>
  );
}

function MemberAwards({ record, token }: { record: OwnMemberRecord; token: string | null }) {
  const look = useDashboardStyles();
  const styles = useCompanyStyles();
  const [open, setOpen] = useState<string[]>([]);
  const awards = record.awards.filter((award) => !token || award.token === token);
  if (!awards.length) return null;
  return (
    <Section title="Your employee awards">
      <Rows>
        {awards.map((award) => {
          const shown = open.includes(award.uuid);
          const vestingOf = (uuid: string) => {
            const vesting = award.vestings.find((item) => item.uuid === uuid);
            return vesting
              ? `from ${formatShareCount(vesting.shares)} vested ${formatDate(vesting.vestedOn)}`
              : 'from an earlier vesting';
          };
          return (
            <View key={award.uuid} style={look.award}>
              <Text accessibilityRole="header" style={look.awardTitle}>
                {record.classes.find(({ uuid }) => uuid === award.token)?.name ?? 'Employee award'} ·{' '}
                {formatDate(award.termsOn)}
              </Text>
              <AwardStatus award={award} holdingNote />
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: shown }}
                onPress={() =>
                  setOpen((items) => (shown ? items.filter((item) => item !== award.uuid) : [...items, award.uuid]))
                }
              >
                <Text style={look.toggle}>{shown ? 'Hide award details' : 'Show award details'}</Text>
              </Pressable>
              {shown && (
                <View style={{ gap: 6 }}>
                  <Text style={styles.muted}>{award.terms}</Text>
                  <Text style={styles.muted}>{award.schedule}</Text>
                  <Text style={styles.muted}>Dates do not vest an award automatically.</Text>
                  {award.vestings.map((vesting) => (
                    <Text key={vesting.uuid} style={styles.muted}>
                      {formatDate(vesting.vestedOn)} · {formatShareCount(vesting.shares)} recorded vested
                    </Text>
                  ))}
                  {award.ends.map((event) => (
                    <Text key={event.uuid} style={styles.muted}>
                      {formatDate(event.companyEventOn)} · {formatShareCount(event.unvestedShares)} unvested and{' '}
                      {formatShareCount(event.vestedShares)} vested unissued rights ended · {event.reason}
                    </Text>
                  ))}
                  {award.vestingReversals.map((event) => (
                    <Text key={event.uuid} style={styles.muted}>
                      {formatDate(event.companyEventOn)} · {formatShareCount(event.reversedShares)} vesting reversed ·{' '}
                      {vestingOf(event.vesting)} · {event.reason}
                    </Text>
                  ))}
                </View>
              )}
            </View>
          );
        })}
      </Rows>
    </Section>
  );
}
