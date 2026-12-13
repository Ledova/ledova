import { useCallback } from 'react';
import { RecordShell, RecordDownloadFailure, RecordStage } from '@pages/company/ledger/shared/RecordShell';
import {
  REGISTER_GRANT_COPY as COPY,
  grantDecisions,
  formatDateTime,
  type RegisterDecisionKind,
  type RegisterGrant,
  shareCount,
  formatDate,
  formatShortDate,
  ISSUE_GROUPS,
  recordGroup,
  STAGE_TONES,
  type RegisterSteps,
  useGrantRecordDownload,
} from '@ledova/shared';
import { Row, Rows } from '@components/Ledger';
import { PageAction } from '@components/Page';
import { DecisionTrail } from './DecisionTrail';
import { RegisterDecisions } from '@pages/company/shared/RegisterDecisions';
import { BROWSER_FILES } from '@utils/saveFile';
import { RecordSummary } from './RecordSummary';
import { GrantReview } from './GrantReview';

const DECISION_COPY = { ...COPY, DECISIONS: { ...COPY.DECISIONS, apply: 'Record issue' } };

function GrantRows({ grant }: { grant: RegisterGrant }) {
  return (
    <Rows>
      {grant.award && <Row label="Source">Employee award</Row>}
      <Row label="Member">{grant.name}</Row>
      <Row label={COPY.RESIDENTIAL_ADDRESS}>{grant.residentialAddress}</Row>
      <Row label="Member record">{grant.newMember ? 'New member' : 'Existing member'}</Row>
      <Row label={COPY.SHARES}>{shareCount(grant.shares)}</Row>
      <Row label={COPY.TERMS_ON}>{formatDate(grant.termsOn)}</Row>
      <Row label={COPY.COMPANY_EVENT_ON}>{formatDate(grant.companyEventOn, 'Not recorded')}</Row>
      {'registerEntry' in grant &&
        grant.registerEntry &&
        grant.effectiveOn &&
        grant.effectiveOn !== grant.companyEventOn && <Row label="Ledger date">{formatDate(grant.effectiveOn)}</Row>}
      <Row label={COPY.DIRECTOR}>{grant.approvingDirector}</Row>
      <Row label={COPY.TERMS}>{grant.terms}</Row>
      <Row label="Recipient acceptance">
        {grant.acceptanceRequired ? 'Required, evidence retained' : 'Not required by these terms'}
      </Row>
    </Rows>
  );
}

export function GrantRecord({
  grant,
  onPrepared,
  steps,
  guard,
  onSettled,
  visible = true,
  collapsed = false,
  ruled = false,
  onHeldChange,
  newEffectGuard,
  focusKey,
  classLabel,
  reviewTarget,
  onReviewChange,
}: {
  grant: RegisterGrant;
  onPrepared?: (open: () => void) => void;
  steps: RegisterSteps;
  guard: () => void;
  onSettled: () => Promise<unknown>;
  visible?: boolean;
  collapsed?: boolean;
  ruled?: boolean;
  onHeldChange?: (uuid: string, held: boolean) => void;
  newEffectGuard?: (kind: RegisterDecisionKind) => void;
  focusKey?: string;
  classLabel: string;
  reviewTarget: HTMLElement | null;
  onReviewChange: (uuid: string, open: boolean) => void;
}) {
  const decisions = grantDecisions(grant.stage, steps, newEffectGuard);
  const download = useGrantRecordDownload(grant, guard, BROWSER_FILES);
  const context = `grant for ${grant.name} prepared ${formatDateTime(grant.createdAt)}`;
  const documents: ('authority' | 'terms' | 'acceptance')[] = grant.acceptanceEvidence
    ? ['authority', 'terms', 'acceptance']
    : ['authority', 'terms'];
  const reviewChanged = useCallback((open: boolean) => onReviewChange(grant.uuid, open), [grant.uuid, onReviewChange]);
  const documentsView = (
    <>
      <div className="flex flex-wrap gap-2">
        {documents.map((kind) => (
          <PageAction
            key={kind}
            label={`Download ${kind} document`}
            busy={download.isPending && download.variables === kind}
            busyLabel="Downloading…"
            context={context}
            disabled={download.isPending}
            onClick={() => download.mutate(kind)}
          />
        ))}
      </div>
      {download.isError && <RecordDownloadFailure error={download.error} />}
    </>
  );
  return (
    <RecordShell hidden={!visible || collapsed} ruled={ruled} focusKey={focusKey}>
      {visible && (
        <RecordSummary
          name={grant.name}
          figure={shareCount(grant.shares)}
          facts={`${grant.award ? 'Employee award' : 'Non-paid issue'} · ${formatShortDate(grant.companyEventOn, 'Date not recorded')}`}
          status={
            recordGroup(ISSUE_GROUPS, grant.stage) === 'decide'
              ? { tone: STAGE_TONES[grant.stage] ?? 'waiting', label: COPY.STAGES[grant.stage] ?? grant.stage }
              : undefined
          }
        >
          <p className="text-sm text-text-muted">
            {grant.stage === 'applied'
              ? 'These shares are issued ownership. An employee award and its vesting records remain separate.'
              : grant.stage === 'approved'
                ? 'Next: record the approved issue. Approval has not changed ownership.'
                : grant.stage === 'rejected'
                  ? 'This rejected instruction issued no shares.'
                  : 'Ready for approval. No shares issued.'}
          </p>
          <Rows>
            <RecordStage stage={grant.stage}>{COPY.STAGES[grant.stage] ?? grant.stage}</RecordStage>
            <Row label="Prepared by">{grant.preparedByName || 'Name not recorded'}</Row>
            <Row label="Prepared on">{formatDateTime(grant.createdAt)}</Row>
            <Row label={COPY.AUTHORITY_REFERENCE}>{grant.authorityReference}</Row>
            <Row label={COPY.REASON}>{grant.reason}</Row>
            <DecisionTrail proposal={grant} labels={DECISION_COPY.DECISIONS} />
          </Rows>
          <GrantRows grant={grant} />
          <p className="text-sm text-text-muted">{COPY.PROVIDED_BY_COMPANY}</p>
          {documentsView}
        </RecordSummary>
      )}
      <RegisterDecisions
        recordActions
        approveLabel="Review and approve"
        family={decisions.family}
        copy={DECISION_COPY}
        noun="non-paid grant"
        proposal={grant}
        steps={decisions.steps}
        guard={guard}
        newEffectGuard={decisions.newEffectGuard}
        visible={visible}
        onHeldChange={onHeldChange}
        context={context}
        onDecided={onSettled}
        onRefused={onSettled}
        pageReview={{
          target: reviewTarget,
          onChange: reviewChanged,
          onPrepared: decisions.combined ? onPrepared : undefined,
          title: 'Review share issue',
          labels: decisions.labels,
        }}
      >
        {(preview, kind) => (
          <GrantReview
            preview={preview}
            proposal={grant}
            classLabel={classLabel}
            documents={documentsView}
            showOwnership={kind !== 'reject'}
            approving={kind === 'approve'}
          />
        )}
      </RegisterDecisions>
    </RecordShell>
  );
}
