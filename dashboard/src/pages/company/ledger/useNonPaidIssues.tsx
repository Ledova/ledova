import type { ReactNode } from 'react';
import {
  appointmentForRegisterStep,
  useNonPaidIssues as useNonPaidIssueModel,
  type OrderSubmissionOwner,
  type RecordRow,
  type TokenHoldersResponse,
} from '@ledova/shared';
import { GrantForm } from './GrantForm';
import { GrantRecord } from './GrantRecord';
import { LoadError, Loading } from '@components/Ledger';

export function useNonPaidIssues({
  owner,
  guard,
  register,
  company,
  sourceReady = true,
  visible = true,
  onHeldChange,
  member,
  onMemberChange,
  award: awardUuid = '',
  focusRecord,
  open,
  draft,
  onClosed,
  reviewTarget,
  onReviewChange,
}: {
  owner: OrderSubmissionOwner;
  guard: () => void;
  register: TokenHoldersResponse;
  company: string;
  sourceReady?: boolean;
  visible?: boolean;
  onHeldChange?: (token: string, held: boolean) => void;
  member: string;
  onMemberChange: (member: string) => void;
  award?: string;
  focusRecord?: { key: string; uuid: string };
  open: boolean;
  draft: 'open' | 'paused' | 'closed';
  onClosed: (recorded?: boolean) => void;
  reviewTarget: HTMLElement | null;
  onReviewChange: (uuid: string, open: boolean) => void;
}) {
  const model = useNonPaidIssueModel({
    owner,
    guard,
    register,
    company,
    sourceReady,
    visible,
    onHeldChange,
    award: awardUuid,
    open,
    draft,
    onClosed,
  });
  const form = (model.shown || !!model.formAppointment) && (
    <div hidden={!model.shown} className="flex flex-col gap-3">
      {model.stale ? (
        <LoadError retry={model.retry} busy={model.busy}>
          The non-paid issue form could not be loaded.
        </LoadError>
      ) : model.appointments.isSuccess && !model.appointment && !model.formAppointment ? (
        <p className="text-sm text-text-muted">{model.readOnlyNote}</p>
      ) : model.award.isSuccess && model.members.isSuccess && !model.recipientReady ? (
        <p className="text-sm text-text-muted">
          This award’s recipient needs current retained particulars before a grant can be prepared.
        </p>
      ) : (
        !model.formVisible && <Loading>Loading the non-paid issue form…</Loading>
      )}
      {model.formAppointment && (
        <div hidden={!model.formVisible}>
          <GrantForm
            key={`${model.formAppointment.uuid}/${awardUuid}/${member}`}
            owner={owner}
            guard={model.check}
            company={company}
            token={register.token.uuid}
            people={model.people}
            classLabel={register.token.name + ' (' + register.token.symbol + ')'}
            member={member}
            onMemberChange={onMemberChange}
            appointment={model.formAppointment}
            blocked={!open || !model.ready || model.stale || model.busy}
            visible={model.formVisible}
            onHeldChange={model.setFormHeld}
            canPrepare={
              model.supported &&
              model.recipientReady &&
              !!appointmentForRegisterStep(
                model.appointments.isSuccess
                  ? model.appointments.data.filter((item) => item.uuid === model.formAppointment?.uuid)
                  : [],
                company,
                'prepare',
              )
            }
            onRefused={model.retry}
            onCancel={model.cancel}
            onRecorded={model.recorded}
            award={awardUuid ? model.award.data : undefined}
            awardMember={model.awardMember}
          />
        </div>
      )}
    </div>
  );
  const status =
    !model.loading && sourceReady && model.readable && model.grants.isError ? (
      <LoadError
        retry={() => model.refresh().catch(() => {})}
        busy={model.grants.isFetching || model.appointments.isFetching}
      >
        Non-paid issues could not be loaded.
      </LoadError>
    ) : null;
  const records: RecordRow<ReactNode>[] = (model.grants.data ?? []).map((grant) => ({
    uuid: grant.uuid,
    stage: grant.stage,
    companyEventOn: grant.companyEventOn,
    createdAt: grant.createdAt,
    shown: model.listed,
    held: model.heldRecords.has(grant.uuid),
    render: ({ collapsed, ruled }) => (
      <GrantRecord
        grant={grant}
        onPrepared={model.supported && model.prepared === grant.uuid ? model.review : undefined}
        steps={model.steps}
        guard={model.privateGuard}
        newEffectGuard={model.newEffectGuard}
        visible={model.listed}
        collapsed={collapsed}
        ruled={ruled}
        focusKey={
          focusRecord?.uuid === grant.uuid
            ? focusRecord.key
            : model.prepared === grant.uuid
              ? model.prepared
              : undefined
        }
        onHeldChange={model.recordHeld}
        onSettled={model.refresh}
        classLabel={`${register.token.name} (${register.token.symbol})`}
        reviewTarget={reviewTarget}
        onReviewChange={onReviewChange}
      />
    ),
  }));
  return {
    form,
    loading: model.loading,
    status,
    records,
    empty: model.empty,
    held: model.held,
    formShown: model.formShown,
    refreshRecords: model.refreshRecords,
  };
}
