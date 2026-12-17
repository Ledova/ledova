import { useLayoutEffect, useRef, useState } from 'react';
import { type QueryKey, useQueryClient } from '@tanstack/react-query';
import { useAbortableRequest } from './useAbortableRequest';
import { createRegisterInspectionCopy, getRegisterInspectionPreview } from '../services/company-tokens';
import type { RegisterInspectionPreview, RegisterInspectionRequest, TokenHoldersResponse } from '../types';
import { isCalendarDate, sydneyToday } from '../utils/date';
import { downloadedFile, type FileDelivery } from '../utils/downloads';
import { useApiClient } from './useApiClient';
import { hasProblems, type Problems } from './useErrorSummary';
import type { OrderSubmissionSession } from './useSubmissionOwner';

type Draft = { instruction: string; recipient: string; requestedOn: string };

type Target = { preview: RegisterInspectionPreview; request: Readonly<RegisterInspectionRequest> };

export function useClassInspectionCopy({
  register,
  registerQueryKey,
  guard,
  sourceReady,
  onDownloaded,
  files,
  session,
}: {
  register: TokenHoldersResponse;
  registerQueryKey: QueryKey;
  guard: () => void;
  sourceReady: boolean;
  onDownloaded?: () => void;
  files: FileDelivery;
  session?: OrderSubmissionSession;
}) {
  const apiClient = useApiClient();
  const today = sydneyToday();
  const [draft, setDraft] = useState<Draft>({ instruction: '', recipient: '', requestedOn: today });
  const [target, setTarget] = useState<Target | null>(null);
  const [busy, setBusy] = useState<'preview' | 'download' | null>(null);
  const [error, setError] = useState('');
  const [downloaded, setDownloaded] = useState(false);
  const { mounted, pending, begin, finish, abort } = useAbortableRequest();
  const cache = useQueryClient().getQueryCache();
  const source = cache.find({ queryKey: registerQueryKey, exact: true });
  const latest = useRef({ source, target });
  useLayoutEffect(() => {
    const changed = latest.current.source !== source;
    latest.current = { source: sourceReady ? source : undefined, target };
    const retire = () => {
      latest.current.target = null;
      abort();
      setTarget(null);
    };
    if (changed || !sourceReady || !source) retire();
    if (!sourceReady || !source) return;
    return cache.subscribe((event) => {
      if (event.query === source && (event.type === 'updated' || event.type === 'removed')) retire();
    });
  }, [abort, cache, source, sourceReady, target]);
  const missing = (value: string) => !value.trim() || value.trim().length > 255;
  const problems: Problems<keyof Draft> = {
    instruction: missing(draft.instruction) && 'Give the written instruction reference.',
    recipient: missing(draft.recipient) && 'Give the recipient.',
    requestedOn:
      (!isCalendarDate(draft.requestedOn) || draft.requestedOn > today) &&
      'Enter a request date no later than today (Sydney).',
  };
  const blocked = !!busy || !sourceReady || !register.initialized;
  const assertCurrent = (controller: AbortController) => {
    guard();
    if (
      !mounted.current ||
      latest.current.source !== source ||
      controller.signal.aborted ||
      source?.state.status !== 'success' ||
      source.state.fetchStatus !== 'idle' ||
      source.state.isInvalidated
    )
      throw new Error('The inspection source changed.');
  };
  const preview = async () => {
    if (pending.current || blocked || hasProblems(problems)) return;
    const controller = begin();
    setBusy('preview');
    setTarget(null);
    setDownloaded(false);
    setError('');
    const request = {
      instruction: draft.instruction.trim(),
      recipient: draft.recipient.trim(),
      requestedOn: draft.requestedOn,
    };
    try {
      assertCurrent(controller);
      const { data } = await getRegisterInspectionPreview(apiClient, register.token.uuid, {
        ...session?.requestConfig(),
        signal: controller.signal,
        ledovaSubmissionGuard: () => assertCurrent(controller),
      });
      assertCurrent(controller);
      if (
        data.token !== register.token.uuid ||
        typeof data.appointment !== 'string' ||
        !data.appointment ||
        !Number.isSafeInteger(data.registerSequence) ||
        data.registerSequence < 1 ||
        typeof data.sourceDigest !== 'string' ||
        !/^[0-9a-f]{64}$/.test(data.sourceDigest)
      )
        throw new Error('The inspection preview could not be confirmed.');
      setTarget({
        preview: Object.freeze({ ...data }),
        request: Object.freeze({ ...request, appointment: data.appointment, sourceDigest: data.sourceDigest }),
      });
    } catch {
      if (mounted.current && !controller.signal.aborted)
        setError('The inspection preview could not be confirmed. Try again.');
    } finally {
      finish(controller, () => setBusy(null));
    }
  };
  const download = async () => {
    if (!target || target !== latest.current.target || pending.current || blocked) return;
    const controller = begin();
    setBusy('download');
    setError('');
    try {
      assertCurrent(controller);
      const response = await createRegisterInspectionCopy(apiClient, register.token.uuid, target.request, {
        ...session?.requestConfig(),
        responseType: files.responseType ?? 'blob',
        signal: controller.signal,
        ledovaSubmissionGuard: () => assertCurrent(controller),
      });
      assertCurrent(controller);
      const file = downloadedFile(response);
      if (!file || !/^text\/csv(?:;|$)/.test(file.type)) throw new Error('The inspection copy could not be confirmed.');
      await files.save(
        file.data,
        `register-${register.token.symbol ?? register.token.uuid}-inspection-copy.csv`,
        file.type,
      );
      assertCurrent(controller);
      setTarget(null);
      setDownloaded(true);
      onDownloaded?.();
    } catch {
      if (mounted.current && !controller.signal.aborted) {
        setTarget(null);
        setError('The inspection copy could not be downloaded. Refresh the preview and try again.');
      }
    } finally {
      finish(controller, () => setBusy(null));
    }
  };
  return { today, draft, setDraft, target, setTarget, busy, error, downloaded, problems, blocked, preview, download };
}
