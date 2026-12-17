import { useLayoutEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  downloadRegisterAwardEndFile,
  downloadRegisterAwardFile,
  downloadRegisterAwardVestingFile,
  downloadRegisterAwardVestingReversalFile,
} from '../services/register-awards';
import type { RegisterAward } from '../types';
import type { FileDelivery } from '../utils/downloads';
import { useRecordFileDownload } from './useRecordFileDownload';
import { ownAppointmentsKey } from './useOwnAppointments';
import {
  awardEndsKey,
  awardVestingReversalsKey,
  awardVestingsKey,
  awardsKey,
  useRegisterAwardEnds,
  useRegisterAwardVestingReversals,
  useRegisterAwardVestings,
} from './useRegisterAwards';
import type { OrderSubmissionOwner, OrderSubmissionSession } from './useSubmissionOwner';

type AwardEvent = { kind: 'vesting' | 'end' | 'reversal'; uuid: string };

function useAwardRecordDownload(
  owner: OrderSubmissionOwner,
  award: RegisterAward,
  guard: () => void,
  blocked: boolean,
  visible: boolean,
  events: ReturnType<typeof useRegisterAwardVestings>,
  ends: ReturnType<typeof useRegisterAwardEnds>,
  reversals: ReturnType<typeof useRegisterAwardVestingReversals>,
  files: FileDelivery,
  session?: OrderSubmissionSession,
) {
  const client = useQueryClient();
  const latestReady = useRef({ blocked, visible });
  useLayoutEffect(() => {
    latestReady.current = { blocked, visible };
  }, [blocked, visible]);
  const check = () => {
    guard();
    const keys = [
      [...awardsKey(owner, award.token), award.uuid],
      ownAppointmentsKey(owner),
      awardVestingsKey(owner, award.uuid),
      awardEndsKey(owner, award.uuid),
      awardVestingReversalsKey(owner, award.uuid),
    ];
    if (
      latestReady.current.blocked ||
      !latestReady.current.visible ||
      keys.some((key) => {
        const state = client.getQueryState(key);
        return state?.status !== 'success' || state.fetchStatus !== 'idle';
      })
    )
      throw new Error('Refresh the current award and its events before downloading evidence.');
  };
  return useRecordFileDownload<AwardEvent | undefined>({
    guard: check,
    files,
    session,
    download: (apiClient, event, config) =>
      event?.kind === 'vesting'
        ? downloadRegisterAwardVestingFile(apiClient, event.uuid, config)
        : event?.kind === 'end'
          ? downloadRegisterAwardEndFile(apiClient, event.uuid, config)
          : event?.kind === 'reversal'
            ? downloadRegisterAwardVestingReversalFile(apiClient, event.uuid, config)
            : downloadRegisterAwardFile(apiClient, award.uuid, config),
    snapshot: (event) =>
      event?.kind === 'vesting'
        ? events.data?.find((row) => row.uuid === event.uuid)?.evidenceSnapshot
        : event?.kind === 'end'
          ? ends.data?.find((row) => row.uuid === event.uuid)?.evidenceSnapshot
          : event?.kind === 'reversal'
            ? reversals.data?.find((row) => row.uuid === event.uuid)?.evidenceSnapshot
            : award.agreementSnapshot,
    fallback: (event) => `award-${event?.uuid || award.uuid}`,
  });
}

export function useAwardRecord({
  owner,
  award,
  guard,
  blocked,
  visible,
  files,
  session,
  onSettled,
  onReset,
}: {
  owner: OrderSubmissionOwner;
  award: RegisterAward;
  guard: () => void;
  blocked: boolean;
  visible: boolean;
  files: FileDelivery;
  session?: OrderSubmissionSession;
  onSettled: () => Promise<unknown>;
  onReset: () => void;
}) {
  const client = useQueryClient();
  const available = useRef(visible && !blocked);
  useLayoutEffect(() => {
    available.current = visible && !blocked;
  }, [visible, blocked]);
  const events = useRegisterAwardVestings(owner, award.company, award.uuid, guard, session);
  const ends = useRegisterAwardEnds(owner, award.company, award.uuid, guard, session);
  const reversals = useRegisterAwardVestingReversals(owner, award.company, award.uuid, guard, session);
  const recordGuard = () => {
    guard();
    if (
      !available.current ||
      [
        awardVestingsKey(owner, award.uuid),
        awardEndsKey(owner, award.uuid),
        awardVestingReversalsKey(owner, award.uuid),
      ].some((key) => {
        const state = client.getQueryState(key);
        return state?.status !== 'success' || state.fetchStatus !== 'idle';
      })
    )
      throw new Error('Refresh this award and its current records before continuing.');
  };
  const download = useAwardRecordDownload(
    owner,
    award,
    guard,
    blocked,
    visible,
    events,
    ends,
    reversals,
    files,
    session,
  );
  const settle = async () => {
    guard();
    await Promise.all([
      events.refetch({ throwOnError: true }),
      ends.refetch({ throwOnError: true }),
      reversals.refetch({ throwOnError: true }),
      onSettled(),
    ]);
    guard();
    onReset();
  };
  const eventReady = [events, ends, reversals].every((query) => query.isSuccess && !query.isFetching);
  return { events, ends, reversals, recordGuard, download, settle, eventReady };
}
