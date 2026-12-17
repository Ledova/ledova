import { useCallback, type ReactNode } from 'react';
import { Text, View, type ViewInstance } from 'react-native';
import {
  DESTINATIONS,
  useInvestorIssues as useInvestorIssueModel,
  type OrderSubmissionOwner,
  type RecordRow,
  type TokenHoldersResponse,
} from '@ledova/shared';
import { Action, Actions, LoadError, Loading } from '../../components/Ledger';
import { orderSubmissionSession } from '../../services/orderSubmissions';
import { AllotmentRecord } from './AllotmentRecord';
import { AllotmentForm } from './IssueForms';
import { useLedgerStyles } from './useLedgerStyles';

export function useInvestorIssues({
  owner,
  company,
  register,
  guard,
  accountGuard,
  sourceReady,
  onHeldChange,
  member,
  onMemberChange,
  onEdit,
  focusRecord,
  open,
  draft,
  onClosed,
  reviewing,
  onReviewChange,
  onFocusRecord,
  onSetup,
}: {
  owner: OrderSubmissionOwner;
  company: string;
  register: TokenHoldersResponse;
  guard: () => void;
  accountGuard: () => void;
  sourceReady: boolean;
  onHeldChange: (held: boolean) => void;
  member: string;
  onMemberChange: (member: string) => void;
  onEdit: () => void;
  focusRecord?: { key: string; uuid: string };
  open: boolean;
  draft: 'open' | 'paused' | 'closed';
  onClosed: (recorded?: boolean) => void;
  reviewing: string | null;
  onReviewChange: (uuid: string, open: boolean) => void;
  onFocusRecord: (record: ViewInstance) => void;
  onSetup: () => void;
}) {
  const look = useLedgerStyles();
  const heldChange = useCallback((_: string, held: boolean) => onHeldChange(held), [onHeldChange]);
  const model = useInvestorIssueModel({
    owner,
    company,
    register,
    guard,
    accountGuard,
    sourceReady,
    onHeldChange: heldChange,
    open,
    draft,
    onClosed,
    session: orderSubmissionSession,
  });
  const setup = !model.supported && (
    <>
      {sourceReady && <Text style={look.muted}>Set up this share register before issuing shares.</Text>}
      {model.appointment && model.privateReady && (
        <Actions>
          <Action
            primary
            disabled={model.held}
            label={DESTINATIONS.companyRegisterImport.title}
            accessibilityLabel={`${DESTINATIONS.companyRegisterImport.title} (${register.token.name})`}
            onPress={onSetup}
          />
        </Actions>
      )}
    </>
  );
  const form = model.editing && (
    <View style={[look.fields, !open && look.hidden]}>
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
        onEdit={onEdit}
        appointment={model.editing}
        guard={model.financialGuard}
        newEffectGuard={model.formGuard}
        blocked={!open || model.blocked || model.members.isFetching}
        visible={model.formVisible}
        onHeldChange={model.setFormHeld}
        onCancel={model.cancel}
        onRecorded={model.recorded}
      />
    </View>
  );
  const status = model.appointments.isError ? (
    <LoadError retry={() => model.appointments.refetch()} busy={model.appointments.isFetching}>
      Your appointments could not be loaded.
    </LoadError>
  ) : model.loading ? null : !model.readable ? (
    <Text style={look.muted}>A current company register appointment is required to read share issues.</Text>
  ) : (
    <>
      {!model.appointment && <Text style={look.muted}>{model.readOnlyNote}</Text>}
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
        focusKey={
          focusRecord?.uuid === allotment.uuid
            ? focusRecord.key
            : model.prepared === allotment.uuid
              ? model.prepared
              : undefined
        }
        onFocus={onFocusRecord}
        reviewing={reviewing}
        onReviewChange={onReviewChange}
        ruled={ruled}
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
