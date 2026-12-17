import type { ReactNode } from 'react';
import { generatePath } from 'react-router-dom';
import { pageTitle } from '@utils/destinations';
import {
  DESTINATIONS,
  useInvestorIssues as useInvestorIssueModel,
  type OrderSubmissionOwner,
  type RecordRow,
  type TokenHoldersResponse,
} from '@ledova/shared';
import { Actions, PageLink } from '@components/Page';
import { LoadError, Loading } from '@components/Ledger';
import { AllotmentForm } from './AllotmentForm';
import { AllotmentRecord } from './AllotmentRecord';

export type IssueSectionProps = {
  owner: OrderSubmissionOwner;
  company: string;
  register: TokenHoldersResponse;
  guard: () => void;
  sourceReady?: boolean;
  visible?: boolean;
  onHeldChange?: (token: string, held: boolean) => void;
  member: string;
  onMemberChange: (member: string) => void;
  focusRecord?: { key: string; uuid: string };
  open: boolean;
  draft: 'open' | 'paused' | 'closed';
  onClosed: (recorded?: boolean) => void;
  reviewTarget: HTMLElement | null;
  onReviewChange: (uuid: string, open: boolean) => void;
};

export function useInvestorIssues({
  owner,
  company,
  register,
  guard,
  sourceReady = true,
  visible = true,
  onHeldChange,
  member,
  onMemberChange,
  focusRecord,
  open,
  draft,
  onClosed,
  reviewTarget,
  onReviewChange,
}: IssueSectionProps) {
  const model = useInvestorIssueModel({
    owner,
    company,
    register,
    guard,
    sourceReady,
    visible,
    onHeldChange,
    open,
    draft,
    onClosed,
  });
  const setup = !model.supported && (
    <>
      {sourceReady && <p className="text-sm text-text-muted">Set up this share register before issuing shares.</p>}
      {model.appointment && model.privateReady && (
        <Actions>
          <PageLink
            primary
            disabled={model.held}
            to={generatePath(DESTINATIONS.companyRegisterImport.path, { uuid: register.token.uuid })}
            label={pageTitle('companyRegisterImport')}
          />
        </Actions>
      )}
    </>
  );
  const form = model.editing && (
    <div hidden={!open} className="flex flex-col gap-3">
      {model.members.isPending ? (
        <Loading>Loading retained recipients…</Loading>
      ) : model.members.isError ? (
        <LoadError retry={() => model.members.refetch()} busy={model.members.isFetching}>
          The retained recipients could not be loaded.
        </LoadError>
      ) : null}
      <AllotmentForm
        key={model.editing.uuid + '/' + member}
        company={company}
        token={register.token.uuid}
        classLabel={`${register.token.name} (${register.token.symbol})`}
        people={model.people}
        member={member}
        onMemberChange={onMemberChange}
        appointment={model.editing}
        guard={model.financialGuard}
        newEffectGuard={model.formGuard}
        blocked={!open || model.blocked || model.members.isFetching}
        visible={model.formVisible}
        onHeldChange={model.setFormHeld}
        onCancel={model.cancel}
        onRecorded={model.recorded}
      />
    </div>
  );
  const status = model.appointments.isError ? (
    <LoadError retry={() => model.appointments.refetch()} busy={model.appointments.isFetching}>
      Your appointments could not be loaded.
    </LoadError>
  ) : model.loading ? null : !model.readable ? (
    <p className="text-sm text-text-muted">A current company register appointment is required to read share issues.</p>
  ) : (
    <>
      {!model.appointment && <p className="text-sm text-text-muted">{model.readOnlyNote}</p>}
      {model.allotments.isError && (
        <LoadError
          retry={() => model.refresh().catch(() => {})}
          busy={model.allotments.isFetching || model.appointments.isFetching}
        >
          External allotments could not be loaded.
        </LoadError>
      )}
    </>
  );
  const records: RecordRow<ReactNode>[] = (model.allotments.data ?? []).map((allotment) => ({
    uuid: allotment.uuid,
    stage: allotment.stage,
    companyEventOn: allotment.companyEventOn,
    createdAt: allotment.createdAt,
    shown: model.listed,
    held: !!model.decisionHolds[allotment.uuid],
    render: ({ collapsed, ruled }) => (
      <AllotmentRecord
        allotment={allotment}
        steps={model.steps}
        guard={model.financialGuard}
        visible={model.listed}
        collapsed={collapsed}
        ruled={ruled}
        focusKey={
          focusRecord?.uuid === allotment.uuid
            ? focusRecord.key
            : model.prepared === allotment.uuid
              ? model.prepared
              : undefined
        }
        reviewTarget={reviewTarget}
        onReviewChange={onReviewChange}
        onHeldChange={model.recordHeld}
        newEffectGuard={model.decisionGuard}
        onSettled={() => model.refresh(true)}
      />
    ),
  }));
  return {
    setup,
    form,
    loading: model.loading,
    status,
    records,
    empty: model.empty,
    held: model.held,
    prepare: model.prepare,
    formShown: model.formShown,
    refreshRecords: model.refreshRecords,
  };
}
