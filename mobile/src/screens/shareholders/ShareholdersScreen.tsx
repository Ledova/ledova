import { useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, RefreshControl, Text, View, type ScrollViewInstance, type ViewInstance } from 'react-native';
import { useNavigation, usePreventRemove } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { randomUUID } from 'expo-crypto';
import {
  FIELD_LIMITS,
  PAGE_SIZE,
  REGISTER_COPY,
  REGISTER_ENTRY_COPY,
  formatDate,
  formatShareCount,
  needsIdentityReview,
  sharePercentage,
  shareholderList,
  useErrorSummary,
  usePersonRegistration,
  useSubmissionOwner,
  type OrderSubmissionOwner,
  type Person,
  type RegisterEntryKind,
  type TokenHoldersResponse,
} from '@ledova/shared';
import { AccountCheck } from '../../components/AccountCheck';
import { CompanyContextNotice } from '../../components/CompanyContextNotice';
import { FilterPopover } from '../../components/FilterPopover';
import { CustomModal } from '../../components/modal';
import {
  Action,
  Actions,
  Fact,
  FormActions,
  LinkRow,
  LoadError,
  LoadMore,
  Loading,
  Outcome,
  Rows,
  Section,
  ShowMore,
} from '../../components/Ledger';
import { Page } from '../../components/Page';
import { Pager } from '../../components/Pager';
import { Field } from '../../components/Field';
import { SelectField } from '../../components/SelectField';
import { useAppTheme } from '../../contexts';
import { useCompanyStyles } from '../../hooks/useCompanyStyles';
import { useCompanyRegisters } from '../../hooks/useCompanyRegisters';
import { useCompanyPageScope } from '../../hooks/useCompanyPageScope';
import { RegisterAccess } from '../../components/RegisterAccess';
import type { SignedInStackParamList } from '../../navigation/SignedInNavigator';
import { orderSubmissionSession } from '../../services/orderSubmissions';
import { AddShareholder } from './AddShareholder';
import { useShareholderStyles } from './useShareholderStyles';
import { Input } from '../../components/Input';

const TITLE = 'Shareholders';
const LEDE = 'Who holds shares and what they hold in each class.';
const SEARCH_DELAY_MS = 300;
const NO_CLASSES: TokenHoldersResponse[] = [];
const NO_PEOPLE: Person[] = [];
const NOUN = ['person', 'people'] as const;

const counted = (count: number) => `${formatShareCount(String(count))} ${count === 1 ? NOUN[0] : NOUN[1]}`;

export function ShareholdersScreen() {
  const { owner, boundary } = useSubmissionOwner(orderSubmissionSession);
  const { scope, choosing, directory } = useCompanyPageScope(owner, boundary.get);
  if (owner && scope.scope)
    return (
      <CompanyShareholders
        key={`${owner.userUuid}/${owner.ownerAccountUuid}/${orderSubmissionSession.getEpoch()}/${scope.scope}`}
        owner={owner}
        currentOwner={boundary.get}
        company={scope.scope}
        available={scope.available}
      />
    );
  return (
    <Page testID="shareholders-scroll" title={TITLE} lede={LEDE}>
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

function CompanyShareholders({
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
  const form = useCompanyStyles();
  const look = useShareholderStyles();
  const navigation = useNavigation<NativeStackNavigationProp<SignedInStackParamList>>();
  const source = useCompanyRegisters(owner, currentOwner, company, 'Shareholders', available);
  const [held, setHeld] = useState(false);
  const [adding, setAdding] = useState<{ member?: string; selected?: string } | null>(null);
  const [deleting, setDeleting] = useState<Person | null>(null);
  usePreventRemove(held, () => {});
  const [refreshing, setRefreshing] = useState(false);
  const [typed, setTyped] = useState('');
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [page, setPage] = useState(1);
  const listTop = useRef<ViewInstance>(null);
  const scroll = useRef<ScrollViewInstance>(null);
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [search, classFilter]);
  useEffect(() => {
    const text = typed.trim();
    if (text === search) return;
    const timer = setTimeout(() => {
      setSearch(text);
      setPage(1);
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [typed, search]);
  const person = usePersonRegistration({
    owner,
    guard: source.guard,
    accountGuard: source.accountGuard,
    company,
    sourceReady: source.ownershipReady,
    onHeldChange: setHeld,
    newKey: randomUUID,
    session: orderSubmissionSession,
  });
  const registers = source.ownershipReady && source.registers ? source.registers : NO_CLASSES;
  const people = person.peopleReady && person.query.data ? person.query.data : NO_PEOPLE;
  const list = useMemo(
    () => shareholderList(registers, people, { class: classFilter, search, page }),
    [registers, people, classFilter, search, page],
  );
  const { shareholders, count, visibleClasses, shownShareholders, shownPeople, unresolved } = list;
  const open = (member: string) => navigation.navigate('Shareholder', { company, member });
  const clear = () => {
    setTyped('');
    setSearch('');
    setPage(1);
  };
  const filtered = !!list.classFilter;
  const status =
    search || filtered
      ? `${count === 0 ? `No ${NOUN[1]}` : counted(count)} ${count === 1 ? 'matches' : 'match'}${search ? ' your search' : ''}.`
      : '';
  return (
    <Page
      ref={scroll}
      key={adding === null ? 'list' : 'add'}
      testID="shareholders-scroll"
      title={TITLE}
      lede={adding === null ? LEDE : undefined}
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
        adding === null && available && source.ownershipReady && (shareholders.length > 0 || people.length > 0) ? (
          <FilterPopover active={filtered || !!search}>
            {(close) => (
              <>
                <View style={form.group}>
                  <Text style={form.text}>Search people</Text>
                  <View style={look.line}>
                    <Input
                      accessibilityLabel="Search people"
                      value={typed}
                      maxLength={100}
                      autoCapitalize="none"
                      autoCorrect={false}
                      onChangeText={setTyped}
                      style={look.fill}
                    />
                    {(!!typed || !!search) && (
                      <Action label="Clear" accessibilityLabel="Clear (Search people)" onPress={clear} />
                    )}
                  </View>
                  {!!status && (
                    <Text accessibilityLiveRegion="polite" style={look.muted}>
                      {status}
                    </Text>
                  )}
                </View>
                <SelectField
                  label="Share class"
                  options={[
                    { value: '', label: 'All classes' },
                    ...registers.map(({ token }) => ({ value: token.uuid, label: `${token.name} · ${token.symbol}` })),
                  ]}
                  value={list.classFilter}
                  onChange={(value) => {
                    close();
                    if (value === list.classFilter) return;
                    setClassFilter(value);
                    setPage(1);
                  }}
                />
              </>
            )}
          </FilterPopover>
        ) : undefined
      }
      refreshControl={
        adding === null ? (
          <RefreshControl
            testID="shareholders-refresh"
            refreshing={refreshing}
            tintColor={theme.colors.interactive.active}
            onRefresh={() => {
              if (!available || refreshing || held) return;
              setRefreshing(true);
              void Promise.all([
                source.retry(),
                person.appointments.refetch(),
                ...(person.readable ? [person.query.refetch()] : []),
              ]).finally(() => setRefreshing(false));
            }}
          />
        ) : undefined
      }
    >
      {source.ownershipReady && (
        <>
          {!!person.outcome && (
            <Outcome>{adding === null ? person.outcome : `${person.outcome} No shares assigned.`}</Outcome>
          )}
          {person.readable && person.query.isError ? (
            <LoadError retry={() => person.query.refetch()} busy={person.query.isFetching}>
              The company people could not be loaded.
            </LoadError>
          ) : person.readable && !person.peopleReady && !person.busy ? (
            <Loading>Loading company people…</Loading>
          ) : null}
          {!person.editing && !!person.error && (
            <Text accessibilityRole="alert" style={form.error}>
              {person.error}
            </Text>
          )}
          {person.appointments.isError && (
            <LoadError retry={() => person.appointments.refetch()} busy={person.appointments.isFetching}>
              Your appointments could not be loaded.
            </LoadError>
          )}
        </>
      )}
      {source.accountError ? (
        <LoadError retry={source.retryAccount} busy={source.isRefreshing}>
          Your account could not be loaded.
        </LoadError>
      ) : source.hasError || source.invalid ? (
        <LoadError retry={source.retry} busy={source.isRefreshing}>
          The register could not be loaded.
        </LoadError>
      ) : !source.ownershipReady ? (
        <Loading>Loading the register…</Loading>
      ) : person.editing ? (
        <PersonForm person={person} />
      ) : adding !== null ? (
        person.canPrepare && person.peopleReady ? (
          <AddShareholder
            company={company}
            registers={registers}
            selected={adding.selected}
            member={adding.member}
            classes={source.classes.data ?? []}
            hasRecipient={people.length > 1}
            onPerson={adding.member ? undefined : person.open}
            onClose={() => setAdding(null)}
          />
        ) : (
          <Actions>
            <Action label="Back" accessibilityLabel="Back to shareholders" onPress={() => setAdding(null)} />
          </Actions>
        )
      ) : (
        <>
          <View ref={listTop}>
            <Section title={list.title}>
              {registers.some(({ initialized }) => !initialized) && (
                <Text style={look.muted}>
                  Unopened classes have no recorded holdings. This list includes only the opened registers.
                </Text>
              )}
              {shareholders.length === 0 && people.length === 0 ? (
                <Text style={look.muted}>No current shareholders yet.</Text>
              ) : (
                <>
                  {count === 0 && (!!search || filtered) && (
                    <Text accessibilityLiveRegion="polite" style={look.muted}>
                      No people match these filters.
                    </Text>
                  )}
                  {unresolved > 0 && (
                    <Text style={look.muted}>
                      {unresolved} {unresolved === 1 ? 'shareholder needs' : 'shareholders need'} identity review. Open
                      their details before relying on these records.
                    </Text>
                  )}
                  {shownShareholders.length > 0 && (
                    <View accessibilityLabel="Company shareholders">
                      <Rows>
                        {shownShareholders.map((member) => {
                          const details = (
                            <>
                              {visibleClasses.map((register) => {
                                const holding =
                                  register.initialized &&
                                  member.holdings.find(({ register: kept }) => kept.token.uuid === register.token.uuid);
                                return (
                                  holding && (
                                    <Text key={register.token.uuid} style={look.muted}>
                                      {register.token.symbol} {formatShareCount(holding.holder.balance)} ·{' '}
                                      {sharePercentage(holding.holder.balance, register.issuedSupply)}
                                    </Text>
                                  )
                                );
                              })}
                              {member.holdings.some(needsIdentityReview) && (
                                <Text style={look.small}>Identity needs review</Text>
                              )}
                            </>
                          );
                          return held ? (
                            <View key={member.member} style={look.row}>
                              <Text style={look.title}>{member.name}</Text>
                              {details}
                            </View>
                          ) : (
                            <LinkRow key={member.member} label={member.name} onPress={() => open(member.member)}>
                              {details}
                            </LinkRow>
                          );
                        })}
                      </Rows>
                    </View>
                  )}
                  {shareholders.length === 0 && <Text style={look.muted}>No current shareholders yet.</Text>}
                  {shownPeople.length > 0 && (
                    <View style={look.stack}>
                      <Text accessibilityRole="header" style={look.heading}>
                        People without shares
                      </Text>
                      <Rows>
                        {shownPeople.map((row) => (
                          <View key={row.member} style={look.row}>
                            <Text style={look.text}>{row.name}</Text>
                            <Text style={look.muted}>{row.residentialAddress}</Text>
                            {person.canPrepare && (
                              <Actions>
                                {row.particularsRetained && (
                                  <Action
                                    label="Add shares"
                                    accessibilityLabel={'Add shares (' + row.name + ')'}
                                    disabled={held || person.busy}
                                    onPress={() => {
                                      person.clearOutcome();
                                      setAdding({ member: row.member });
                                    }}
                                  />
                                )}
                                {row.deletable && (
                                  <Action
                                    destructive
                                    label="Delete"
                                    accessibilityLabel={`Delete (${row.name})`}
                                    disabled={held || person.busy}
                                    onPress={() => setDeleting(row)}
                                  />
                                )}
                              </Actions>
                            )}
                          </View>
                        ))}
                      </Rows>
                    </View>
                  )}
                  <Pager
                    label="Shareholder pages"
                    page={page}
                    count={count}
                    noun={NOUN}
                    onPage={setPage}
                    top={listTop}
                  />
                </>
              )}
            </Section>
          </View>
          <FormerShareholders registers={registers} blocked={held} onOpen={open} />
          {person.canPrepare && (
            <Actions>
              <Action
                primary
                label="Add"
                accessibilityLabel="Add shareholder"
                disabled={held || !person.peopleReady}
                onPress={() => {
                  person.clearOutcome();
                  setAdding({ selected: list.classFilter });
                }}
              />
            </Actions>
          )}
        </>
      )}
      <CustomModal
        visible={!!deleting}
        title="Delete this person?"
        busy={person.busy}
        onClose={() => setDeleting(null)}
        actions={
          <Action
            label={person.busy ? 'Deleting…' : 'Delete'}
            accessibilityLabel={`${person.busy ? 'Deleting…' : 'Delete'} (person)`}
            destructive
            disabled={person.busy}
            onPress={() => {
              if (deleting) void person.remove(deleting).finally(() => setDeleting(null));
            }}
          />
        }
      >
        <Text style={form.text}>
          {deleting?.name}’s particulars, and any access they have to their records, are removed for everyone. This
          can’t be undone.
        </Text>
      </CustomModal>
    </Page>
  );
}

function PersonForm({ person }: { person: ReturnType<typeof usePersonRegistration> }) {
  const styles = useCompanyStyles();
  const checks = useErrorSummary(person.problems);
  const locked = person.busy || person.held || !person.canPrepare;
  return (
    <Section title="Add person" subtitle="Save their details first. You can issue or transfer shares separately.">
      <Field
        label="Name"
        value={person.name}
        maxLength={FIELD_LIMITS.NAME}
        editable={!locked}
        autoFocus
        error={checks.field('name').error}
        onChange={person.setName}
      />
      <Field
        label="Residential address"
        value={person.address}
        maxLength={FIELD_LIMITS.RESIDENTIAL_ADDRESS}
        multiline
        editable={!locked}
        error={checks.field('address').error}
        onChange={person.setAddress}
      />
      {!!person.error && (
        <Text accessibilityRole="alert" style={styles.error}>
          {person.error}
        </Text>
      )}
      <FormActions>
        <Action
          label="Cancel"
          disabled={person.busy || person.held}
          onPress={() => {
            Keyboard.dismiss();
            person.close();
          }}
        />
        <Action
          primary
          label={person.busy ? 'Saving…' : person.held ? 'Retry original save' : 'Add'}
          accessibilityLabel={person.busy || person.held ? undefined : 'Add person'}
          disabled={person.busy || (!person.held && (!person.canPrepare || !person.peopleReady))}
          onPress={() => {
            if (!person.held && !checks.check()) return;
            Keyboard.dismiss();
            void person.save();
          }}
        />
      </FormActions>
    </Section>
  );
}

function FormerShareholders({
  registers,
  blocked,
  onOpen,
}: {
  registers: TokenHoldersResponse[];
  blocked: boolean;
  onOpen: (member: string) => void;
}) {
  const look = useShareholderStyles();
  const classes = registers.filter((register) => register.initialized && register.formerMembers?.length);
  if (!classes.length) return null;
  return (
    <Section title="Former shareholders">
      {classes.map((register) => (
        <View key={register.token.uuid} style={look.stack}>
          <Text accessibilityRole="header" style={look.heading}>
            {register.token.name} · {register.token.symbol}
          </Text>
          <FormerMembers register={register} blocked={blocked} onOpen={onOpen} />
        </View>
      ))}
    </Section>
  );
}

function FormerMembers({
  register,
  blocked,
  onOpen,
}: {
  register: TokenHoldersResponse;
  blocked: boolean;
  onOpen: (member: string) => void;
}) {
  const look = useShareholderStyles();
  const [shown, setShown] = useState(PAGE_SIZE);
  const formers = register.formerMembers ?? [];
  const title = REGISTER_COPY.FORMER_TITLE.toLowerCase();
  return (
    <View style={look.group}>
      <ShowMore show={`Show ${title} (${formers.length})`} hide={`Hide ${title}`}>
        <Text style={look.muted}>{REGISTER_COPY.FORMER_NOTE}</Text>
        <Rows>
          {formers.slice(0, shown).map((former) => {
            const name = former.name || 'Name not recorded';
            return (
              <View key={former.uuid} style={look.row}>
                <Text style={look.name}>{name}</Text>
                <Rows>
                  <Fact label="Shares at cessation">{formatShareCount(former.sharesAtCessation)}</Fact>
                  <Fact label="Ceased on">{formatDate(former.ceasedOn)}</Fact>
                  <Fact label="Identity source">{former.identitySourceDisplay}</Fact>
                  {former.sourceEntrySequence !== null && (
                    <Fact label="Cessation entry">{String(former.sourceEntrySequence)}</Fact>
                  )}
                  {!!former.sourceEntryKind && (
                    <Fact label="Cessation entry kind">
                      {REGISTER_ENTRY_COPY.ENTRY_KINDS[former.sourceEntryKind as RegisterEntryKind]}
                    </Fact>
                  )}
                  {!!former.sourceEffectiveOn && (
                    <Fact label="Source effective date">{formatDate(former.sourceEffectiveOn)}</Fact>
                  )}
                  {!!former.correctedBy && <Fact label="Correction">Cessation corrected by a later entry</Fact>}
                  {!!former.returnedOn && <Fact label="Returned on">{formatDate(former.returnedOn)}</Fact>}
                </Rows>
                {!!former.member && (
                  <Actions>
                    <Action
                      label="Details"
                      accessibilityLabel={`Details (${name})`}
                      disabled={blocked}
                      onPress={() => onOpen(former.member!)}
                    />
                  </Actions>
                )}
              </View>
            );
          })}
        </Rows>
        <LoadMore
          noun="former shareholders"
          hasMore={formers.length > shown}
          failed={false}
          loading={false}
          onLoad={() => setShown(shown + PAGE_SIZE)}
        />
      </ShowMore>
    </View>
  );
}
