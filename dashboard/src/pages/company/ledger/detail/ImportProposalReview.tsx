import {
  REGISTER_IMPORT_COPY,
  REGISTER_IMPORT_DECISIONS,
  formatShortDate,
  hasSupportingRecords,
  registerImportTotals,
  refusalSentences,
  shareCount,
  type RegisterImport,
  type RegisterSteps,
  type TokenHoldersResponse,
  type useImportPreparation,
} from '@ledova/shared';
import { Status } from '@components/Ledger';
import { FormActions, PageAction } from '@components/Page';
import type { ReactNode } from 'react';

import { ImportCorrectionComparison } from './ImportCorrectionComparison';
import { ImportSummaryRows } from './ImportSummaryRows';
import { ImportSupportingRecords } from './ImportSupportingRecords';
import { MemberRecords, MemberRow } from '@pages/company/ledger/shared/MemberRecords';

type Preparation = ReturnType<typeof useImportPreparation>;

export function ImportProposalReview({
  proposal,
  source,
  shareClass,
  register,
  classReview,
  cancelAction,
  pending,
  busy,
  blocked,
  canPrepare,
  steps,
  kind,
  editing,
  preview,
  decision,
  currentTarget,
  showRecovery,
  ready,
  deciding,
  classContentHeld,
  track,
  finish,
  loadPreview,
}: {
  proposal: RegisterImport;
  source: string | null;
  shareClass?: { name: string; symbol: string; type?: string };
  register?: TokenHoldersResponse;
  classReview: ReactNode;
  cancelAction: ReactNode;
  pending: boolean;
  busy: boolean;
  blocked: boolean;
  canPrepare: boolean;
  steps: RegisterSteps;
  kind: 'approve' | 'apply';
  editing: boolean;
  preview: Preparation['preview'];
  decision: Preparation['decision'];
  currentTarget: Preparation['currentTarget'];
  showRecovery: boolean;
  ready: boolean;
  deciding: boolean;
  classContentHeld: boolean;
  track: (key: string, work: unknown) => void;
  finish: Preparation['finish'];
  loadPreview: Preparation['loadPreview'];
}) {
  return (
    <section aria-label={proposal.status === 'applied' ? 'Recorded ledger' : 'Review ledger'} className="space-y-5">
      {proposal.status === 'applied' && (
        <p className="text-sm text-text-primary">
          <Status tone="done">Recorded</Status>
        </p>
      )}
      <ImportSummaryRows
        className={shareClass?.name ?? register?.token.name ?? 'Not recorded'}
        classCode={shareClass?.symbol ?? register?.token.symbol ?? 'Not recorded'}
        classType={shareClass?.type}
        asAt={proposal.asAt}
        total={registerImportTotals(proposal.members).total}
        shareholders={proposal.members.length}
      />
      <fieldset disabled={pending} className="min-w-0">
        {classReview}
      </fieldset>
      {proposal.correctionOf && <p className="text-sm text-text-muted">Correction: {proposal.reason}</p>}
      {hasSupportingRecords(proposal) && (
        <ImportSupportingRecords
          source={source}
          asicIssuedTotal={proposal.asicIssuedTotal}
          asicMemberCount={proposal.asicMemberCount}
          registerEvidence={proposal.registerEvidence}
          asicEvidence={proposal.asicEvidence}
        />
      )}
      <MemberRecords members={proposal.members} />
      {!!proposal.formerMembers.length && (
        <ul aria-label="Former shareholders" className="divide-y divide-border-subtle">
          {proposal.formerMembers.map((member, index) => (
            <MemberRow
              key={index}
              name={member.name}
              shares={shareCount(member.shares)}
              address={member.residentialAddress}
              facts={`Former shareholder · Ceased ${formatShortDate(member.ceasedOn)}`}
            />
          ))}
        </ul>
      )}
      {proposal.status === 'submitted' && canPrepare && steps.reject && (
        <p className="text-xs text-text-muted">{REGISTER_IMPORT_COPY.EDIT_NOTE}</p>
      )}
      {editing && (
        <p role="status" className="text-sm text-text-muted">
          {REGISTER_IMPORT_COPY.REOPENING}
        </p>
      )}
      {proposal.status === 'submitted' && !steps[kind] && (
        <p className="text-sm text-text-muted">
          {kind === 'apply'
            ? 'These records are reviewed. A company appointee with confirmation access must confirm the mirror before ownership is recorded.'
            : 'These records are saved. A company appointee with review access must review them before confirmation.'}
        </p>
      )}
      {proposal.status === 'submitted' && (
        <>
          {proposal.correctionOf && preview && <ImportCorrectionComparison comparison={preview.comparison} />}
          {preview?.unmetRequirements.length ? (
            <ul role="alert" className="space-y-1 text-sm text-error-light">
              {refusalSentences(preview.unmetRequirements, REGISTER_IMPORT_DECISIONS.unmet).map((sentence) => (
                <li key={sentence}>{sentence}</li>
              ))}
            </ul>
          ) : null}
          <FormActions>
            {decision.error && !currentTarget && !showRecovery && !pending && (
              <PageAction
                label="Load confirmation"
                disabled={busy || deciding || blocked || !steps[kind]}
                onClick={() => void loadPreview()}
              />
            )}
            {cancelAction}
            {!showRecovery && (
              <PageAction
                label={kind === 'approve' && !steps.apply ? 'Record review' : 'Confirm'}
                busy={pending || decision.busy}
                busyLabel={pending ? 'Confirming…' : 'Loading confirmation…'}
                primary
                disabled={!ready || deciding || classContentHeld}
                onClick={() => track('confirm', decision.confirm())}
              />
            )}
          </FormActions>
        </>
      )}
      {proposal.status === 'applied' && (
        <FormActions>
          <PageAction
            label="View ownership"
            context={pending ? 'company ownership' : 'company'}
            primary
            busy={pending}
            disabled={classContentHeld}
            busyLabel="Opening…"
            onClick={() => track('finish', finish())}
          />
        </FormActions>
      )}
    </section>
  );
}
