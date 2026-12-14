import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { Keyboard, RefreshControl, Text, View, type ViewInstance } from 'react-native';
import { useNavigation, usePreventRemove, type NavigationAction, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import {
  DESTINATIONS,
  ISSUE_GROUPS,
  hasCurrentRegisterReadAuthority,
  ownAppointmentsKey,
  useSubmissionOwner,
  type OrderSubmissionOwner,
  type OwnCompanyAppointment,
  type TokenHoldersResponse,
} from '@ledova/shared';
import { AccountCheck } from '../../components/AccountCheck';
import { CompanyContextNotice } from '../../components/CompanyContextNotice';
import { FilterPopover } from '../../components/FilterPopover';
import { Action, Actions, FormActions, LoadError, Loading, Section, useCardStyles } from '../../components/Ledger';
import { CustomModal } from '../../components/modal';
import { Page } from '../../components/Page';
import { Choices } from '../../components/Field';
import { SelectField } from '../../components/SelectField';
import { useAppTheme } from '../../contexts';
import { useCompanyRegisters } from '../../hooks/useCompanyRegisters';
import { useCompanyPageScope } from '../../hooks/useCompanyPageScope';
import { RegisterAccess } from '../../components/RegisterAccess';
import type { SignedInStackParamList } from '../../navigation/SignedInNavigator';
import { orderSubmissionSession } from '../../services/orderSubmissions';
import { GroupedRecords } from './GroupedRecords';
import { useInvestorIssues } from './useInvestorIssues';
import { useRecordFocus } from './useRecordFocus';
import { useLedgerStyles } from './useLedgerStyles';
import { useNonPaidIssues } from './useNonPaidIssues';

const TITLE = DESTINATIONS.companyRegister.tasks.issue;
const LEDE = 'Record a company-approved share issue.';

const KINDS = [
  ['investor', 'Investor issue'],
  ['nonpaid', 'Non-paid issue'],
] as const;

type IssueKind = (typeof KINDS)[number][0];

type IssueRequest = { key: string; token?: string; member?: string; award?: string; record?: string };

export function IssueSharesScreen({ route }: { route: RouteProp<SignedInStackParamList, 'IssueShares'> }) {
  const { owner, boundary } = useSubmissionOwner(orderSubmissionSession);
  const { scope, choosing, directory } = useCompanyPageScope(owner, boundary.get);
  if (owner && scope.scope) {
    const request =
      route.params?.company === scope.scope
        ? { key: `${route.key}/${route.params.record ?? ''}`, ...route.params }
        : undefined;
    return (
      <CompanyIssues
        key={`${owner.userUuid}/${owner.ownerAccountUuid}/${orderSubmissionSession.getEpoch()}/${scope.scope}`}
        owner={owner}
        currentOwner={boundary.get}
        company={scope.scope}
        available={scope.available}
        request={request}
      />
    );
  }
  return (
    <Page testID="issue-shares-scroll" title={TITLE} lede={LEDE}>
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

function CompanyIssues({
  owner,
  currentOwner,
  available,
  company,
  request,
}: {
  owner: OrderSubmissionOwner;
  currentOwner: () => OrderSubmissionOwner | null;
  available: boolean;
  company: string;
  request?: IssueRequest;
}) {
  const theme = useAppTheme();
  const look = useLedgerStyles();
  const { page, content, toTop, focusRecord } = useRecordFocus();
  const source = useCompanyRegisters(owner, currentOwner, company, TITLE, available);
  const [chosen, setChosen] = useState(request?.token ?? '');
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const refreshIssues = useRef<() => Promise<unknown>>(async () => undefined);
  const registers = source.registers ?? [];
  const register = registers.find(({ token }) => token.uuid === chosen) ?? registers[0];
  return (
    <Page
      ref={page}
      innerViewRef={content}
      testID="issue-shares-scroll"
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
        available && source.sourceReady && registers.length > 1 && register ? (
          <FilterPopover>
            {(close) => (
              <SelectField
                label="Share class"
                options={registers.map(({ token }) => ({
                  value: token.uuid,
                  label: `${token.name} · ${token.symbol}`,
                }))}
                value={register.token.uuid}
                disabled={busy}
                onChange={(token) => {
                  if (busy || !source.sourceReady) return;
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
          testID="issue-shares-refresh"
          refreshing={refreshing}
          tintColor={theme.colors.interactive.active}
          onRefresh={() => {
            if (!available || refreshing || busy) return;
            setRefreshing(true);
            void Promise.all([source.retry(), refreshIssues.current()]).finally(() => setRefreshing(false));
          }}
        />
      }
    >
      {source.accountError ? (
        <LoadError retry={source.retryAccount} busy={source.isRefreshing}>
          Your account could not be loaded.
        </LoadError>
      ) : source.hasError || source.invalid ? (
        <LoadError retry={source.retry} busy={source.isRefreshing}>
          The register could not be loaded.
        </LoadError>
      ) : !source.sourceReady && !register ? (
        <Loading>Loading the register…</Loading>
      ) : null}
      {source.sourceReady && register && (
        <Text style={look.muted}>
          {register.token.name} · {register.token.symbol}
        </Text>
      )}
      {register && (
        <ClassIssues
          key={`${company}/${register.token.uuid}`}
          owner={owner}
          company={company}
          register={register}
          guard={source.guard}
          accountGuard={source.accountGuard}
          sourceReady={source.sourceReady}
          request={request && (!request.token || request.token === register.token.uuid) ? request : undefined}
          refreshRef={refreshIssues}
          onBusyChange={setBusy}
          onOpen={toTop}
          onFocusRecord={focusRecord}
        />
      )}
    </Page>
  );
}

function ClassIssues({
  owner,
  company,
  register,
  guard,
  accountGuard,
  sourceReady,
  request,
  refreshRef,
  onBusyChange,
  onOpen,
  onFocusRecord,
}: {
  owner: OrderSubmissionOwner;
  company: string;
  register: TokenHoldersResponse;
  guard: () => void;
  accountGuard: () => void;
  sourceReady: boolean;
  request?: IssueRequest;
  refreshRef: RefObject<() => Promise<unknown>>;
  onBusyChange: (busy: boolean) => void;
  onOpen: () => void;
  onFocusRecord: (record: ViewInstance) => void;
}) {
  const card = useCardStyles();
  const look = useLedgerStyles();
  const client = useQueryClient();
  const navigation = useNavigation<NativeStackNavigationProp<SignedInStackParamList>>();
  const [preparing, setPreparing] = useState(false);
  const [reviewing, setReviewing] = useState<string | null>(null);
  const reviewChanged = useCallback((uuid: string, open: boolean) => {
    setReviewing((current) => (open ? uuid : current === uuid ? null : current));
  }, []);
  const [kind, setKind] = useState<IssueKind | ''>('');
  const [award, setAward] = useState<string | undefined>();
  const [member, setMember] = useState('new');
  const [answered, setAnswered] = useState('');
  const draft = preparing ? 'open' : kind ? 'paused' : 'closed';
  const prepareLabel = draft === 'paused' ? 'Resume preparation' : 'Prepare';
  const [allotmentHeld, setAllotmentHeld] = useState(false);
  const [grantHeld, setGrantHeld] = useState(false);
  const [edited, setEdited] = useState(false);
  const [leaving, setLeaving] = useState<NavigationAction | null>(null);
  const markEdited = () => setEdited(true);
  const changeMember = (next: string) => {
    markEdited();
    setMember(next);
  };
  const close = () => {
    setEdited(false);
    setLeaving(null);
    Keyboard.dismiss();
    setPreparing(false);
    setKind('');
    setAward(undefined);
    setMember('new');
  };
  const investor = useInvestorIssues({
    owner,
    company,
    register,
    guard,
    accountGuard,
    sourceReady,
    onHeldChange: setAllotmentHeld,
    member,
    onMemberChange: changeMember,
    onEdit: markEdited,
    focusRecord: request?.record ? { key: request.key, uuid: request.record } : undefined,
    open: preparing && kind === 'investor',
    draft,
    onClosed: close,
    reviewing,
    onReviewChange: reviewChanged,
    onFocusRecord,
    onSetup: () => navigation.navigate('RegisterSetup', { company, token: register.token.uuid, from: 'IssueShares' }),
  });
  const nonPaid = useNonPaidIssues({
    owner,
    company,
    register,
    guard,
    accountGuard,
    sourceReady,
    onHeldChange: setGrantHeld,
    member,
    onMemberChange: changeMember,
    onEdit: markEdited,
    award,
    focusRecord: request?.record ? { key: request.key, uuid: request.record } : undefined,
    open: preparing && kind === 'nonpaid',
    draft,
    onClosed: close,
    reviewing,
    onReviewChange: reviewChanged,
    onFocusRecord,
  });
  const held = allotmentHeld || grantHeld;
  usePreventRemove(edited, ({ data }) => {
    if (held) return;
    Keyboard.dismiss();
    setLeaving(data.action);
  });
  const formShown = kind === 'investor' ? investor.formShown : kind === 'nonpaid' && nonPaid.formShown;
  const open = preparing || !!reviewing;
  useEffect(() => {
    onBusyChange(open || held || draft === 'paused');
  }, [onBusyChange, open, held, draft]);
  useEffect(() => () => onBusyChange(false), [onBusyChange]);
  useEffect(() => {
    if (open) onOpen();
  }, [open, onOpen]);
  useLayoutEffect(() => {
    refreshRef.current = async () => {
      guard();
      await client.refetchQueries({ queryKey: ownAppointmentsKey(owner), exact: true });
      const appointments = client.getQueryState<OwnCompanyAppointment[]>(ownAppointmentsKey(owner));
      if (appointments?.status !== 'success' || !hasCurrentRegisterReadAuthority(appointments.data ?? [], company))
        return;
      await Promise.allSettled([investor.refreshRecords(), nonPaid.refreshRecords()]);
    };
  });
  if (request && answered !== request.key && !held) {
    setAnswered(request.key);
    if (request.record) {
      setPreparing(false);
    } else if (request.award || request.member) {
      setPreparing(true);
      setKind(request.award ? 'nonpaid' : '');
      setAward(request.award);
      setMember(request.member ?? 'new');
    }
  }
  const status = (
    <>
      {investor.setup}
      {(investor.loading || nonPaid.loading) && <Loading>Loading share issues…</Loading>}
      {investor.status}
      {nonPaid.status}
    </>
  );
  const browsing = !preparing && !reviewing;
  return (
    <>
      {leaving && !held && (
        <CustomModal
          visible
          title="Leave this page?"
          onClose={() => setLeaving(null)}
          actions={
            <Action
              destructive
              label="Leave"
              onPress={() => {
                setLeaving(null);
                navigation.dispatch(leaving);
              }}
            />
          }
        >
          <Text style={look.text}>You have unsaved changes on this page.</Text>
        </CustomModal>
      )}
      <View style={preparing ? look.hidden : reviewing ? undefined : card.card}>
        {browsing && (
          <Text accessibilityRole="header" style={card.title}>
            Share issues
          </Text>
        )}
        {!preparing && status}
        {browsing && investor.empty && nonPaid.empty && <Text style={look.muted}>No share issues recorded yet.</Text>}
        <GroupedRecords
          grouping={ISSUE_GROUPS}
          rows={[...investor.records, ...nonPaid.records]}
          requested={request?.record ? { key: request.key, record: request.record } : undefined}
          browsing={browsing}
        />
      </View>
      {investor.prepare && browsing && (
        <Actions>
          <Action
            primary
            label={prepareLabel}
            accessibilityLabel={`${prepareLabel} (issue)`}
            disabled={held || !sourceReady}
            onPress={() => setPreparing(true)}
          />
        </Actions>
      )}
      <View style={!preparing && look.hidden}>
        <Section title="Prepare share issue">
          {preparing && status}
          <Choices
            legend={award ? 'Issue from a vested award' : 'Was money received for these shares?'}
            options={KINDS}
            value={kind}
            disabled={held || !!award}
            onChange={(next) => {
              Keyboard.dismiss();
              setKind(next);
            }}
          />
          {!kind && !award && (
            <Text style={look.muted}>
              Choose Investor issue for an external AUD payment or Non-paid issue for a grant. For vested shares, start
              from the employee award.
            </Text>
          )}
          {investor.form}
          {nonPaid.form}
          {!formShown && (
            <FormActions>
              <Action label="Cancel" accessibilityLabel="Cancel (share issue)" disabled={held} onPress={close} />
            </FormActions>
          )}
        </Section>
      </View>
    </>
  );
}
