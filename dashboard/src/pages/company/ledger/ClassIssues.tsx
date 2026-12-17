import { useCallback, useEffect, useRef, useState } from 'react';
import { ISSUE_GROUPS, type OrderSubmissionOwner, type TokenHoldersResponse } from '@ledova/shared';
import { Choices } from '@components/Choices';
import { Loading, Section } from '@components/Ledger';
import { Actions, FormActions, PageAction } from '@components/Page';
import { useShareholderReturn } from './shared/shareholders';
import { GroupedRecords } from './GroupedRecords';
import { useInvestorIssues } from './useInvestorIssues';
import { useNonPaidIssues } from './useNonPaidIssues';
import { useIssueEntryRead } from './useIssueEntryRead';

const KINDS = [
  ['investor', 'Investor issue'],
  ['nonpaid', 'Non-paid issue'],
] as const;

type IssueKind = (typeof KINDS)[number][0];

interface IssueRequest {
  key: string;
  member?: string;
  award?: string;
  record?: string;
}

export function ClassIssues({
  owner,
  company,
  register,
  guard,
  sourceReady,
  visible,
  onAllotmentHeld,
  onGrantHeld,
  request,
}: {
  owner: OrderSubmissionOwner;
  company: string;
  register: TokenHoldersResponse;
  guard: () => void;
  sourceReady: boolean;
  visible: boolean;
  onAllotmentHeld: (token: string, held: boolean) => void;
  onGrantHeld: (token: string, held: boolean) => void;
  request?: IssueRequest;
}) {
  const returnToShareholder = useShareholderReturn(company, request?.member);
  const [origin, setOrigin] = useState<'issue' | 'shareholder'>();
  const preparing = !!origin;
  const [reviewing, setReviewing] = useState<string | null>(null);
  const [reviewTarget, setReviewTarget] = useState<HTMLDivElement | null>(null);
  const reviewChanged = useCallback((uuid: string, open: boolean) => {
    setReviewing((current) => (open ? uuid : current === uuid ? null : current));
  }, []);
  const [returnToAction, setReturnToAction] = useState(false);
  const prepareAction = useRef<HTMLButtonElement>(null);
  const preparation = useRef<HTMLDivElement>(null);
  const [kind, setKind] = useState<IssueKind | ''>('');
  const [award, setAward] = useState<string | undefined>();
  const [member, setMember] = useState('new');
  const [recipientEdited, setRecipientEdited] = useState(false);
  const changeMember = (next: string) => {
    setRecipientEdited(true);
    setMember(next);
  };
  const [answered, setAnswered] = useState('');
  const draft = preparing ? 'open' : kind ? 'paused' : 'closed';
  const prepareLabel = draft === 'paused' ? 'Resume preparation' : 'Prepare';
  const close = (recorded = false) => {
    if (!recorded && origin === 'shareholder' && returnToShareholder) return returnToShareholder();
    setOrigin(undefined);
    setReturnToAction(!recorded);
    setKind('');
    setAward(undefined);
    setMember('new');
    setRecipientEdited(false);
  };
  useEffect(() => {
    if (visible && preparing) preparation.current?.focus();
  }, [visible, preparing]);
  const investor = useInvestorIssues({
    owner,
    company,
    register,
    guard,
    sourceReady,
    visible,
    onHeldChange: onAllotmentHeld,
    member,
    onMemberChange: changeMember,
    focusRecord: request?.record ? { key: request.key, uuid: request.record } : undefined,
    open: preparing && kind === 'investor',
    draft,
    onClosed: close,
    reviewTarget,
    onReviewChange: reviewChanged,
  });
  const nonPaid = useNonPaidIssues({
    owner,
    company,
    register,
    guard,
    sourceReady,
    visible,
    onHeldChange: onGrantHeld,
    member,
    onMemberChange: changeMember,
    award,
    focusRecord: request?.record ? { key: request.key, uuid: request.record } : undefined,
    open: preparing && kind === 'nonpaid',
    draft,
    onClosed: close,
    reviewTarget,
    onReviewChange: reviewChanged,
  });
  useIssueEntryRead({
    owner,
    company,
    token: register.token.uuid,
    guard,
    visible,
    sourceReady,
    refreshRecords: () => Promise.allSettled([investor.refreshRecords(), nonPaid.refreshRecords()]),
  });
  const held = investor.held || nonPaid.held;
  const formShown = kind === 'investor' ? investor.formShown : kind === 'nonpaid' && nonPaid.formShown;
  useEffect(() => {
    if (visible && !preparing && returnToAction && sourceReady && prepareAction.current) {
      prepareAction.current.focus();
      setReturnToAction(false);
    }
  }, [visible, preparing, returnToAction, sourceReady, investor.prepare]);
  if (request && answered !== request.key && !held) {
    setAnswered(request.key);
    if (request.record) {
      setOrigin(undefined);
      setReturnToAction(false);
    } else if (request.award || request.member) {
      setOrigin(!request.award && returnToShareholder ? 'shareholder' : 'issue');
      setReturnToAction(false);
      setKind(request.award ? 'nonpaid' : '');
      setAward(request.award);
      setMember(request.member ?? 'new');
      setRecipientEdited(false);
    }
  }
  const status = (
    <>
      {(investor.loading || nonPaid.loading) && <Loading>Loading share issues…</Loading>}
      {investor.status}
      {nonPaid.status}
    </>
  );
  const browsing = !preparing && !reviewing;
  return (
    <div role="region" aria-label="Share issue workflow" className="space-y-5">
      <div hidden={!browsing}>
        <Section title="Share issues">
          {browsing && status}
          {investor.empty && nonPaid.empty && <p className="text-sm text-text-muted">No share issues recorded yet.</p>}
          <GroupedRecords
            grouping={ISSUE_GROUPS}
            rows={[...investor.records, ...nonPaid.records]}
            requested={request?.record ? { key: request.key, record: request.record } : undefined}
          />
        </Section>
      </div>
      {browsing && investor.setup}
      {investor.prepare && browsing && (
        <Actions>
          <PageAction
            ref={prepareAction}
            label={prepareLabel}
            context="issue"
            primary
            disabled={held || !sourceReady}
            onClick={() => {
              setReturnToAction(false);
              setOrigin('issue');
            }}
          />
        </Actions>
      )}
      <div hidden={!reviewing} className="space-y-5">
        {reviewing && status}
        <div ref={setReviewTarget} />
      </div>
      <div
        ref={preparation}
        tabIndex={-1}
        hidden={!preparing}
        data-unsaved={(visible && preparing && recipientEdited) || undefined}
        className="focus:outline-none"
      >
        <Section title="Prepare share issue">
          {preparing && status}
          <Choices
            legend={award ? 'Issue from a vested award' : 'Was money received for these shares?'}
            options={KINDS}
            value={kind}
            disabled={held || !!award}
            onChange={setKind}
          />
          {!kind && !award && (
            <p className="text-sm text-text-muted">
              Choose Investor issue for an external AUD payment or Non-paid issue for a grant. For vested shares, start
              from the employee award.
            </p>
          )}
          {investor.form}
          {nonPaid.form}
          {preparing && investor.setup}
          {!formShown && (
            <FormActions>
              <PageAction label="Cancel" disabled={held} onClick={() => close()} />
            </FormActions>
          )}
        </Section>
      </div>
    </div>
  );
}
