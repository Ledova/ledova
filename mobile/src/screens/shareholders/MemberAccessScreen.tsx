import { WorkspaceLinks } from '../../components/WorkspaceLinks';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Keyboard, RefreshControl, View, type ScrollViewInstance } from 'react-native';
import { usePreventRemove, type RouteProp } from '@react-navigation/native';
import { randomUUID } from 'expo-crypto';
import {
  useErrorSummary,
  useMemberAccessForm,
  useMemberAccessView,
  type OrderSubmissionOwner,
  type TokenHoldersResponse,
} from '@ledova/shared';
import { Action, Actions, ErrorText, LoadError, Outcome } from '../../components/Ledger';
import { Page, useRefreshControl } from '../../components/Page';
import { useCompanyRegisters } from '../../hooks/useCompanyRegisters';
import { RegisterLoadState, RegisterUnavailable } from '../../components/RegisterAccess';
import { CompanyScopedPage, type CompanyPageProps } from '../../components/CompanyScopedPage';
import type { SignedInStackParamList } from '../../navigation/SignedInNavigator';
import { orderSubmissionSession } from '../../services/orderSubmissions';
import { MemberAccessLists } from './MemberAccessLists';
import { MemberAccessModals } from './MemberAccessModals';
import { MemberInviteForm } from './MemberInviteForm';
import { useShareholderStyles } from './useShareholderStyles';

const TITLE = 'Member access';
const LEDE = 'Invite people to their records and manage their access.';

export function MemberAccessScreen({ route }: { route: RouteProp<SignedInStackParamList, 'MemberAccess'> }) {
  return (
    <CompanyScopedPage testID="member-access-scroll" title={TITLE} lede={LEDE}>
      {({ key, ...scope }) => {
        const inviteMember = route.params?.company === scope.company ? route.params.inviteMember : undefined;
        return <CompanyMemberAccess key={`${key}/${inviteMember ?? ''}`} {...scope} inviteMember={inviteMember} />;
      }}
    </CompanyScopedPage>
  );
}

function CompanyMemberAccess({
  owner,
  currentOwner,
  available,
  company,
  inviteMember,
}: CompanyPageProps & {
  inviteMember?: string;
}) {
  const scroll = useRef<ScrollViewInstance>(null);
  const source = useCompanyRegisters(owner, currentOwner, company, 'member access', available);
  const [open, setOpen] = useState(false);
  const toTop = useCallback(() => scroll.current?.scrollTo({ y: 0, animated: false }), []);
  const refreshControl = useRefreshControl(!available || open, () => source.retry());

  return (
    <Page
      ref={scroll}
      testID="member-access-scroll"
      title={TITLE}
      lede={LEDE}
      links={!open && <WorkspaceLinks current="MemberAccess" />}
      available={available && source.sourceReady}
      unavailable={<RegisterUnavailable owner={owner} available={available} source={source} />}
      refreshControl={<RefreshControl testID="member-access-refresh" {...refreshControl} />}
    >
      <RegisterLoadState source={source} loading={!source.registers} invalid={false} />
      {!!source.registers && (
        <MemberAccess
          owner={owner}
          guard={source.guard}
          company={company}
          registers={source.registers}
          sourceReady={source.sourceReady}
          available={available && source.sourceReady}
          inviteMember={inviteMember}
          refreshing={refreshControl.refreshing}
          onOpenChange={setOpen}
          toTop={toTop}
        />
      )}
    </Page>
  );
}

function MemberAccess({
  owner,
  guard,
  company,
  registers,
  sourceReady,
  available,
  inviteMember,
  refreshing,
  onOpenChange,
  toTop,
}: {
  owner: OrderSubmissionOwner;
  guard: () => void;
  company: string;
  registers: TokenHoldersResponse[];
  sourceReady: boolean;
  available: boolean;
  inviteMember?: string;
  refreshing: boolean;
  onOpenChange: (open: boolean) => void;
  toTop: () => void;
}) {
  const look = useShareholderStyles();
  const {
    access,
    awards,
    candidates,
    recipientsError,
    recipientsReady,
    member,
    email,
    memberName,
    setInvitation,
    reason,
    setReason,
    held,
    problems,
    refresh,
  } = useMemberAccessForm({
    company,
    owner,
    guard,
    registers,
    sourceReady,
    inviteMember,
    newKey: randomUUID,
    session: orderSubmissionSession,
  });
  const checks = useErrorSummary(problems);
  const [running, setRunning] = useState(false);
  const view = useMemberAccessView(company, inviteMember, member, access.invitationReceipt);
  usePreventRemove(held, () => {});
  const busy = held || refreshing;
  useEffect(() => {
    onOpenChange(view.inviting || !!view.revokeMember || held);
  }, [onOpenChange, view.inviting, view.revokeMember, held]);
  const retryReady = !!access.retry && !access.busy;
  useEffect(() => {
    if (view.inviting || retryReady) toTop();
  }, [view.inviting, retryReady, toTop]);
  const error = access.readFailed ? access.failure : access.error;
  const closeInvitation = () => {
    Keyboard.dismiss();
    checks.reset();
    view.setInviting(false);
  };
  return (
    <>
      {access.readFailed && (
        <LoadError
          retry={() => {
            setRunning(true);
            void refresh().finally(() => setRunning(false));
          }}
          busy={running || access.busy}
        >
          Member access could not be loaded.
        </LoadError>
      )}
      <ErrorText>{error}</ErrorText>
      {!!access.notice && <Outcome>{access.notice}</Outcome>}
      {access.retry && (
        <Actions>
          <Action
            label="Retry"
            accessibilityLabel="Retry original company member action"
            disabled={access.busy}
            onPress={() => void access.recover()}
          />
        </Actions>
      )}
      <View style={[look.stack, view.inviting && look.hidden]}>
        <MemberAccessLists
          access={access}
          view={view}
          checks={checks}
          memberName={memberName}
          reason={reason}
          setReason={setReason}
          held={held}
          busy={busy}
        />
        {access.admin && (
          <Actions>
            <Action
              label="Invite"
              accessibilityLabel="Invite (member)"
              primary
              disabled={busy}
              onPress={() => {
                checks.reset();
                view.setInviting(true);
              }}
            />
          </Actions>
        )}
      </View>
      {view.inviting && access.admin && (
        <MemberInviteForm
          company={company}
          access={access}
          awards={awards}
          candidates={candidates}
          recipientsError={recipientsError}
          recipientsReady={recipientsReady}
          member={member}
          email={email}
          setInvitation={setInvitation}
          checks={checks}
          held={held}
          onClose={closeInvitation}
        />
      )}
      <MemberAccessModals available={available} access={access} view={view} held={held} reason={reason} />
    </>
  );
}
