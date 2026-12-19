import { useMemo, useRef } from 'react';
import { Text, View, type ViewInstance } from 'react-native';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import {
  memberLabel,
  ownershipColorIndex,
  ownershipLabel,
  ownershipView,
  REGISTER_IMPORT_COPY,
  useCompanyOwnership,
  type OwnershipCompany,
  type OwnMemberRecord,
} from '@ledova/shared';
import { Action, Actions, LinkRow, LoadError, Rows, Section } from '../../components/Ledger';
import { Pager } from '../../components/Pager';
import { useAppTheme } from '../../contexts';
import { useCompanyStyles } from '../../hooks/useCompanyStyles';
import type { SignedInStackParamList } from '../../navigation/SignedInNavigator';
import { ClassDetails, Metrics, OwnershipClasses, OwnershipHolders, OwnRecords, Trail } from './DashboardOwnership';
import { MemberAwards, type AwardFocus } from './MemberAwards';
import { useDashboardStyles } from './useDashboardStyles';

type CompanyRead = ReturnType<typeof useCompanyOwnership>;
export type Place = { company: string; token: string; page: number };

export function RecordsUnavailable({ held, onBack }: { held: boolean; onBack: () => void }) {
  const styles = useCompanyStyles();
  return (
    <Section title="Records unavailable">
      <Text accessibilityRole="alert" style={styles.muted}>
        {held
          ? 'Finish your pending request before opening these records.'
          : 'This link is no longer available to your account.'}
      </Text>
      <Actions>
        <Action label="Back to overview" onPress={onBack} />
      </Actions>
    </Section>
  );
}

export function CompanyRegister({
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

export function CompanyOwnership({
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
