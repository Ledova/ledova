import { useCallback, type ReactNode } from 'react';
import { Text, View, type ViewInstance } from 'react-native';
import {
  appointmentForRegisterStep,
  useNonPaidIssues as useNonPaidIssueModel,
  type OrderSubmissionOwner,
  type RecordRow,
  type TokenHoldersResponse,
} from '@ledova/shared';
import { LoadError, Loading } from '../../components/Ledger';
import { orderSubmissionSession } from '../../services/orderSubmissions';
import { GrantRecord } from './GrantRecord';
import { GrantForm } from './IssueForms';
import { useLedgerStyles } from './useLedgerStyles';

export function useNonPaidIssues({
  owner,
  guard,
  accountGuard,
  register,
  company,
  sourceReady,
  onHeldChange,
  member,
  onMemberChange,
  onEdit,
  award: awardUuid = '',
  focusRecord,
  open,
  draft,
  onClosed,
  reviewing,
  onReviewChange,
  onFocusRecord,
}: {
  owner: OrderSubmissionOwner;
  guard: () => void;
  accountGuard: () => void;
  register: TokenHoldersResponse;
  company: string;
  sourceReady: boolean;
  onHeldChange: (held: boolean) => void;
  member: string;
  onMemberChange: (member: string) => void;
  onEdit: () => void;
  award?: string;
  focusRecord?: { key: string; uuid: string };
  open: boolean;
  draft: 'open' | 'paused' | 'closed';
  onClosed: (recorded?: boolean) => void;
  reviewing: string | null;
  onReviewChange: (uuid: string, open: boolean) => void;
  onFocusRecord: (record: ViewInstance) => void;
}) {
  const look = useLedgerStyles();
  const heldChange = useCallback((_: string, held: boolean) => onHeldChange(held), [onHeldChange]);
  const model = useNonPaidIssueModel({
    owner,
    guard,
    accountGuard,
    register,
    company,
    sourceReady,
    onHeldChange: heldChange,
    award: awardUuid,
    open,
    draft,
    onClosed,
    session: orderSubmissionSession,
  });
  const form = (model.shown || !!model.formAppointment) && (
    <View style={[look.fields, !model.shown && look.hidden]}>
      {model.stale ? (
        <LoadError retry={model.retry} busy={model.busy}>
          The non-paid issue form could not be loaded.
        </LoadError>
      ) : model.appointments.isSuccess && !model.appointment && !model.formAppointment ? (
        <Text style={look.muted}>{model.readOnlyNote}</Text>
      ) : model.award.isSuccess && model.members.isSuccess && !model.recipientReady ? (
        <Text style={look.muted}>
          This award’s recipient needs current retained particulars before a grant can be prepared.
        </Text>
      ) : (
        !model.formVisible && <Loading>Loading the non-paid issue form…</Loading>
      )}
      {model.formAppointment && (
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
          onEdit={onEdit}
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
      )}
    </View>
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
        focusKey={
          focusRecord?.uuid === grant.uuid
            ? focusRecord.key
            : model.prepared === grant.uuid
              ? model.prepared
              : undefined
        }
        onFocus={onFocusRecord}
        onHeldChange={model.recordHeld}
        onSettled={model.refresh}
        classLabel={`${register.token.name} (${register.token.symbol})`}
        reviewing={reviewing}
        onReviewChange={onReviewChange}
        ruled={ruled}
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
