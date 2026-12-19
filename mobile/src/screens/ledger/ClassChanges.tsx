import { useCallback, useEffect, useLayoutEffect, useState, type RefObject } from 'react';
import { Text, View, type ViewInstance } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import {
  REGISTER_ENTRY_COPY,
  REGISTER_IMPORT_COPY,
  entriesKey,
  entryLabel,
  entryWithPeople,
  importsKey,
  openingRecordsLink,
  ownAppointmentsKey,
  registerHoldersKey,
  registerSteps,
  useHeldRecords,
  useRegisterEntries,
  useRegisterEntryDeletion,
  useRegisterImports,
  type OrderSubmissionOwner,
  type RegisterEntry,
  type TokenHoldersResponse,
} from '@ledova/shared';
import {
  Action,
  Actions,
  LoadError,
  QueryLoadError,
  LoadMore,
  Loading,
  Outcome,
  useCardStyles,
} from '../../components/Ledger';
import { CustomModal } from '../../components/modal';
import { useCompanyStyles } from '../../hooks/useCompanyStyles';
import { orderSubmissionSession } from '../../services/orderSubmissions';
import { ClassEntries } from './ClassEntries';
import { ImportRecord } from './ImportRecord';
import { useLedgerStyles } from './useLedgerStyles';
import { settledQueryGuard, useRegisterReadCheck } from './useRegisterReadCheck';

export function ClassChanges({
  owner,
  company,
  register,
  guard,
  accountGuard,
  sourceReady,
  record,
  onFocusRecord,
  refreshRef,
  onBusyChange,
  onReviewChange,
  onOpen,
  onSetup,
}: {
  owner: OrderSubmissionOwner;
  company: string;
  register: TokenHoldersResponse;
  guard: () => void;
  accountGuard: () => void;
  sourceReady: boolean;
  record?: string;
  onFocusRecord: (record: ViewInstance) => void;
  refreshRef: RefObject<() => Promise<unknown>>;
  onBusyChange: (busy: boolean) => void;
  onReviewChange: (open: boolean) => void;
  onOpen: () => void;
  onSetup: () => void;
}) {
  const card = useCardStyles();
  const look = useLedgerStyles();
  const form = useCompanyStyles();
  const client = useQueryClient();
  const token = register.token.uuid;
  const { appointments, readable, check } = useRegisterReadCheck(owner, company, guard, accountGuard, sourceReady);
  const enabled = readable && !appointments.isFetching && sourceReady;
  const history = useRegisterEntries(owner, token, check, enabled, orderSubmissionSession);
  const imports = useRegisterImports(owner, token, check, enabled, orderSubmissionSession);
  const removal = useRegisterEntryDeletion({ owner, token, guard: check, session: orderSubmissionSession });
  const [deleting, setDeleting] = useState<RegisterEntry | null>(null);
  const steps = appointments.isSuccess ? registerSteps(appointments.data, company) : null;
  const readOnly = !!steps && !Object.values(steps).some(Boolean);
  const settled = sourceReady && readable && appointments.fetchStatus === 'idle';
  const entriesReady = settled && !history.isPending && !history.hasError && !history.isFetching;
  const importsReady = settled && imports.isSuccess && imports.fetchStatus === 'idle';
  const importGuard = settledQueryGuard(check, client, importsKey(owner, token), 'opening records');
  const [openingReview, setOpeningReview] = useState<string | null>(null);
  const openingChanged = useCallback((uuid: string, open: boolean) => {
    setOpeningReview((current) => (open ? uuid : current === uuid ? null : current));
  }, []);
  const { recordHeld, held } = useHeldRecords();
  const open = !!openingReview;
  useEffect(() => {
    onBusyChange(open || held);
  }, [onBusyChange, open, held]);
  useEffect(() => {
    onReviewChange(open);
  }, [onReviewChange, open]);
  useEffect(
    () => () => {
      onBusyChange(false);
      onReviewChange(false);
    },
    [onBusyChange, onReviewChange],
  );
  useEffect(() => {
    if (open) onOpen();
  }, [open, onOpen]);
  const openingSettled = async (keys: readonly unknown[][]) => {
    try {
      guard();
    } catch {
      return;
    }
    await Promise.all(keys.map((queryKey) => client.invalidateQueries({ queryKey })));
  };
  const openingChanges = [importsKey(owner, token), registerHoldersKey(owner), entriesKey(owner, token)];
  useLayoutEffect(() => {
    refreshRef.current = () => Promise.allSettled([history.refresh(), imports.refetch({ cancelRefetch: false })]);
  });
  const link = importsReady && !held ? openingRecordsLink(imports.data) : null;
  return (
    <>
      <View style={openingReview ? look.hidden : card.card}>
        <Text accessibilityRole="header" style={card.title}>
          Changes
        </Text>
        <View style={look.stack}>
          {appointments.isError && (
            <QueryLoadError query={appointments}>Your appointments could not be loaded.</QueryLoadError>
          )}
          {appointments.isError ? null : !appointments.isSuccess ||
            appointments.isFetching ||
            !sourceReady ||
            (readable && (history.isPending || (history.isFetching && !history.isLoadingMore))) ? (
            <Loading>Loading register entries…</Loading>
          ) : !readable ? (
            <Text style={look.muted}>A current company register appointment is required to read register entries.</Text>
          ) : history.hasError ? (
            <LoadError retry={history.retry} busy={history.isFetching}>
              Register entries could not be loaded.
            </LoadError>
          ) : entriesReady && history.entries.length === 0 ? (
            <Text style={look.muted}>No changes recorded yet.</Text>
          ) : null}
          <ClassEntries
            entries={history.entries}
            visible={entriesReady}
            renderAction={(entry) =>
              entriesReady && !history.moreFailed && steps?.prepare && entry.deletable ? (
                <Action
                  destructive
                  label="Delete"
                  accessibilityLabel={`Delete (${entryLabel(entry)})`}
                  disabled={held || removal.busy}
                  onPress={() => setDeleting(entry)}
                />
              ) : null
            }
          />
          {!!removal.outcome && <Outcome>{removal.outcome}</Outcome>}
          {!!removal.error && (
            <Text accessibilityRole="alert" style={form.error}>
              {removal.error}
            </Text>
          )}
          {readable && (
            <LoadMore
              noun="register entries"
              hasMore={history.hasMore}
              failed={history.moreFailed}
              loading={history.isLoadingMore}
              disabled={!entriesReady}
              onLoad={history.loadMore}
            />
          )}
        </View>
      </View>
      {readable && (
        <View style={openingReview ? undefined : card.card}>
          {!openingReview && (
            <>
              <Text accessibilityRole="header" style={card.title}>
                Opening records
              </Text>
              {readOnly && <Text style={look.muted}>{REGISTER_IMPORT_COPY.READ_ONLY_NOTE}</Text>}
              {imports.isPending ? (
                <Loading>Loading imports…</Loading>
              ) : imports.isError ? (
                <QueryLoadError query={imports}>Imports could not be loaded.</QueryLoadError>
              ) : importsReady && imports.data.length === 0 ? (
                <Text style={look.muted}>{REGISTER_IMPORT_COPY.EMPTY}</Text>
              ) : null}
            </>
          )}
          <View accessibilityLabel="Opening records">
            {(imports.data ?? []).map((proposal, index) => (
              <ImportRecord
                key={proposal.uuid}
                proposal={proposal}
                focusKey={record === proposal.uuid ? record : undefined}
                onFocus={onFocusRecord}
                steps={steps ?? {}}
                guard={importGuard}
                visible={importsReady}
                ruled={index > 0}
                reviewing={openingReview}
                onReviewChange={openingChanged}
                onHeldChange={recordHeld}
                onDecided={() => openingSettled(openingChanges)}
                onRefused={() => openingSettled([...openingChanges, ownAppointmentsKey(owner)])}
              />
            ))}
          </View>
          {!openingReview && !!link && !!steps?.prepare && (
            <Actions>
              <Action label={link} accessibilityLabel={`${link} (${register.token.name})`} onPress={onSetup} />
            </Actions>
          )}
        </View>
      )}
      <CustomModal
        visible={!!deleting}
        title={`Delete this ${deleting ? (REGISTER_ENTRY_COPY.ENTRY_KINDS[deleting.kind] ?? 'entry').toLowerCase() : 'entry'}?`}
        busy={removal.busy}
        onClose={() => setDeleting(null)}
        actions={
          <Action
            label={removal.busy ? 'Deleting…' : 'Delete'}
            accessibilityLabel={`${removal.busy ? 'Deleting…' : 'Delete'} (entry)`}
            destructive
            disabled={removal.busy}
            onPress={() => {
              if (deleting) void removal.remove(deleting).finally(() => setDeleting(null));
            }}
          />
        }
      >
        <Text style={form.text}>
          The {deleting ? entryWithPeople(deleting) : 'entry'} is removed for everyone, with the records behind it. This
          can’t be undone.
        </Text>
      </CustomModal>
    </>
  );
}
