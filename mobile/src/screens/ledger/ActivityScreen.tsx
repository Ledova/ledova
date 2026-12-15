import { useRef, useState } from 'react';
import { Text, View, type ViewInstance } from 'react-native';
import { useIsFocused, useNavigation, type NavigationProp, type RouteProp } from '@react-navigation/native';
import {
  ACTIVITY_ACTIONS,
  DESTINATIONS,
  pageOf,
  useRegisterActivity,
  useRegisterClasses,
  useSubmissionOwner,
  type OrderSubmissionOwner,
  type RegisterActivity,
} from '@ledova/shared';
import { AccountCheck } from '../../components/AccountCheck';
import { CompanyContextNotice } from '../../components/CompanyContextNotice';
import { FilterPopover } from '../../components/FilterPopover';
import { Action, Actions, LinkRow, LoadError, Loading, Rows, Section } from '../../components/Ledger';
import { Page } from '../../components/Page';
import { Pager } from '../../components/Pager';
import { RegisterAccess } from '../../components/RegisterAccess';
import { SelectField } from '../../components/SelectField';
import { useCompanyPageScope } from '../../hooks/useCompanyPageScope';
import type { SignedInStackParamList } from '../../navigation/SignedInNavigator';
import { orderSubmissionSession } from '../../services/orderSubmissions';
import { useLedgerStyles } from './useLedgerStyles';

const TITLE = DESTINATIONS.companyRegister.views.activity;
const LEDE = 'Review issues, transfers, opening records and corrections.';

export function ActivityScreen({ route }: { route: RouteProp<SignedInStackParamList, 'Activity'> }) {
  const { owner, boundary } = useSubmissionOwner(orderSubmissionSession);
  const { scope, choosing, directory } = useCompanyPageScope(owner, boundary.get);
  if (owner && scope.scope)
    return (
      <CompanyActivity
        key={`${owner.userUuid}/${owner.ownerAccountUuid}/${orderSubmissionSession.getEpoch()}/${scope.scope}`}
        owner={owner}
        currentOwner={boundary.get}
        company={scope.scope}
        available={scope.available}
        pending={route.params?.company === scope.scope && !!route.params.attention}
      />
    );
  return (
    <Page title={TITLE} lede={LEDE}>
      {!owner ? (
        <AccountCheck />
      ) : directory.hasError ? (
        <LoadError retry={directory.retry} busy={directory.isRefreshing}>
          Your company access could not be confirmed.
        </LoadError>
      ) : choosing ? (
        <Loading>Loading activity…</Loading>
      ) : (
        <CompanyContextNotice />
      )}
    </Page>
  );
}

function CompanyActivity({
  owner,
  currentOwner,
  company,
  available,
  pending,
}: {
  owner: OrderSubmissionOwner;
  currentOwner: () => OrderSubmissionOwner | null;
  company: string;
  available: boolean;
  pending: boolean;
}) {
  const look = useLedgerStyles();
  const navigation = useNavigation<NavigationProp<SignedInStackParamList>>();
  const focused = useIsFocused();
  const top = useRef<ViewInstance>(null);
  const [choosing, setChoosing] = useState<RegisterActivity['task']>();
  const [chosen, setChosen] = useState('');
  const [attention, setAttention] = useState(pending);
  const [page, setPage] = useState(1);
  const guard = () => {
    if (currentOwner() !== owner) throw new Error('Your signed-in account changed. Reopen Activity.');
  };
  const read = useRegisterClasses(owner, guard, orderSubmissionSession, available && focused);
  const classes = (read.data ?? []).filter((item) => item.companyUuid === company);
  const activity = useRegisterActivity(
    owner,
    company,
    classes,
    guard,
    available && focused && read.isSuccess && !read.isFetching,
    attention,
    orderSubmissionSession,
  );
  const token = classes.find((row) => row.uuid === chosen)?.uuid;
  const records = activity.rows.filter((row) => !token || row.token === token);
  const { start, end } = pageOf(records.length, page);
  const tasks = DESTINATIONS.companyRegister.tasks;
  const open = (task: RegisterActivity['task'], selected?: string, record?: string) => {
    if (!selected && !record) {
      setChoosing(task);
      return;
    }
    setChoosing(undefined);
    const target = { company, token: selected ?? '', record };
    if (task === 'issue') navigation.navigate('IssueShares', target);
    else if (task === 'transfer') navigation.navigate('TransferShares', target);
    else navigation.navigate('Corrections', target);
  };
  if (activity.readable && choosing)
    return (
      <Page key="choose-class" testID="activity-scroll" title={TITLE} lede={LEDE}>
        <Section title={tasks[choosing]}>
          <Text style={look.muted}>Choose a share class.</Text>
          <Rows>
            {classes.map((item) => (
              <LinkRow
                key={item.uuid}
                label={item.name}
                accessibilityLabel={`${item.name} (${item.symbol})`}
                onPress={() => open(choosing, item.uuid)}
              >
                <Text style={look.small}>{item.symbol}</Text>
              </LinkRow>
            ))}
          </Rows>
          <Actions>
            <Action label="Cancel" onPress={() => setChoosing(undefined)} />
          </Actions>
        </Section>
      </Page>
    );
  return (
    <Page
      testID="activity-scroll"
      title={TITLE}
      lede={LEDE}
      titleAction={
        activity.readable ? (
          <FilterPopover active={!!token || attention}>
            {(close) => (
              <>
                <SelectField
                  label="Share class"
                  value={token ?? ''}
                  options={[
                    { value: '', label: 'All classes' },
                    ...classes.map((item) => ({
                      value: item.uuid,
                      label: `${item.name} · ${item.symbol}`,
                    })),
                  ]}
                  onChange={(value) => {
                    close();
                    setChosen(value);
                    setPage(1);
                  }}
                />
                {(activity.canDecide || attention) && (
                  <SelectField
                    label="Show"
                    value={attention ? 'mine' : ''}
                    options={[
                      { value: '', label: 'All activity' },
                      { value: 'mine', label: 'Needs attention' },
                    ]}
                    onChange={(value) => {
                      close();
                      setAttention(value === 'mine');
                      setPage(1);
                    }}
                  />
                )}
              </>
            )}
          </FilterPopover>
        ) : undefined
      }
    >
      {!available ? (
        <RegisterAccess owner={owner} />
      ) : read.isError ? (
        <LoadError retry={() => read.refetch()} busy={read.isFetching}>
          The share classes could not be loaded.
        </LoadError>
      ) : (
        <View ref={top}>
          <Section title={attention ? 'Needs attention' : 'Register activity'}>
            {activity.hasError ? (
              <LoadError retry={activity.retry} busy={activity.isRefreshing}>
                Activity could not be loaded.
              </LoadError>
            ) : activity.denied ? (
              <Text style={look.muted}>A current company register appointment is required.</Text>
            ) : activity.isLoading ? (
              <Loading>Loading activity…</Loading>
            ) : records.length === 0 ? (
              <Text style={look.muted}>{attention ? 'No decisions waiting for you.' : 'No activity to show.'}</Text>
            ) : (
              <>
                <Rows>
                  {records.slice(start, end).map((row) => (
                    <LinkRow
                      key={row.record}
                      label={row.label}
                      figure={row.figure}
                      accessibilityLabel={[row.label, row.figure, row.detail].filter(Boolean).join(', ')}
                      onPress={() => {
                        activity.refreshRecord(row);
                        open(row.task, row.token, row.record);
                      }}
                    >
                      <Text style={look.small}>{row.detail}</Text>
                    </LinkRow>
                  ))}
                </Rows>
                <Pager
                  label="Activity pages"
                  page={page}
                  count={records.length}
                  noun={['record', 'records']}
                  onPage={setPage}
                  top={top}
                />
              </>
            )}
          </Section>
        </View>
      )}
      {activity.readable && classes.length > 0 && (
        <Actions>
          {ACTIVITY_ACTIONS.map(({ task, label }) => (
            <Action
              key={task}
              label={label}
              accessibilityLabel={tasks[task]}
              onPress={() => open(task, token ?? (classes.length === 1 ? classes[0]?.uuid : undefined))}
            />
          ))}
        </Actions>
      )}
    </Page>
  );
}
