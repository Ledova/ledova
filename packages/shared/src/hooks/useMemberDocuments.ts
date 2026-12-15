import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { REGISTER_MEMBER_DOCUMENT_CATEGORIES } from '../constants/business/register';
import { READ_TIMING } from '../constants/api';
import { uploadRegisterEvidence } from '../services/register-commands';
import {
  createRegisterMemberDocument,
  deleteRegisterMemberDocument,
  downloadRegisterMemberDocumentFile,
  getRegisterMemberDocuments,
} from '../services/register-member-documents';
import type {
  RegisterDocumentFile,
  RegisterEvidence,
  RegisterMemberDocument,
  RegisterMemberDocumentRequest,
} from '../types';
import { downloadedFile, type FileDelivery } from '../utils/downloads';
import { createUserFriendlyError, failureSentence, failureStatus } from '../utils/errors';
import { readEveryPage } from '../utils/pagination';
import {
  appointmentForRegisterStep,
  hasCurrentRegisterReadAuthority,
  isRegisterEvidenceReceipt,
} from '../utils/register-commands';
import { isRegisterMemberDocumentReceipt, type DocumentDraft } from '../utils/register-member-documents';
import { useApiClient } from './useApiClient';
import { ownAppointmentsKey, useOwnAppointments } from './useOwnAppointments';
import type { OrderSubmissionOwner, OrderSubmissionSession } from './useSubmissionOwner';

export type DocumentHolding = { member: string; token: string; label: string };

type Editor = { member: string; token: string; documents: DocumentDraft[] };
type Pending = Editor & { appointment: string };
type Upload = { file: RegisterDocumentFile; appointment: string; key: string; receipt?: RegisterEvidence };

const FILE_REQUIRED = 'Choose at least one document.';
const DOWNLOAD_FAILED = 'The document could not be downloaded. Try again.';
const DELETE_FAILED = 'The document could not be deleted. Refresh and try again.';

export function memberDocumentsKey(owner: OrderSubmissionOwner, company: string) {
  return ['register-member-documents', owner.userUuid, owner.ownerAccountUuid, company];
}

export function useMemberDocuments({
  owner,
  guard,
  accountGuard = guard,
  company,
  member,
  sourceReady,
  holdings,
  readsPaused = false,
  files,
  newKey,
  session,
}: {
  owner: OrderSubmissionOwner;
  guard: () => void;
  accountGuard?: () => void;
  company: string;
  member: string;
  sourceReady: boolean;
  holdings: DocumentHolding[];
  readsPaused?: boolean;
  files: FileDelivery;
  newKey: () => string;
  session?: OrderSubmissionSession;
}) {
  const apiClient = useApiClient();
  const client = useQueryClient();
  const mounted = useRef(true);
  const running = useRef(false);
  const pending = useRef<Pending | null>(null);
  const uploads = useRef(new Map<string, Upload>());
  const confirmed = useRef(new Set<string>());
  const requests = useRef(new Map<string, RegisterMemberDocumentRequest>());
  const [editor, setEditor] = useState<Editor | null>(null);
  const [busy, setBusy] = useState(false);
  const [held, setHeld] = useState(false);
  const [error, setError] = useState('');
  const appointments = useOwnAppointments(owner, accountGuard, {
    enabled: sourceReady && !readsPaused,
    session,
  });
  const authorised =
    sourceReady &&
    appointments.isSuccess &&
    appointments.fetchStatus === 'idle' &&
    hasCurrentRegisterReadAuthority(appointments.data, company);
  const appointment = authorised ? appointmentForRegisterStep(appointments.data, company, 'prepare') : undefined;
  const latest = useRef({ sourceReady, holdings });
  useLayoutEffect(() => {
    latest.current = { sourceReady, holdings };
  }, [sourceReady, holdings]);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const check = () => {
    guard();
    if (!mounted.current || !latest.current.sourceReady)
      throw createUserFriendlyError('Refresh the shareholder and share class before opening documents.');
    const state = client.getQueryState(ownAppointmentsKey(owner));
    const current = client.getQueryData<NonNullable<typeof appointments.data>>(ownAppointmentsKey(owner));
    if (
      state?.status !== 'success' ||
      state.fetchStatus !== 'idle' ||
      !current ||
      !hasCurrentRegisterReadAuthority(current, company)
    )
      throw createUserFriendlyError('Current company register access is required to open documents.');
  };
  const checkPreparation = (expected: string, holding: Pick<Editor, 'member' | 'token'>) => {
    check();
    const current = client.getQueryData<NonNullable<typeof appointments.data>>(ownAppointmentsKey(owner)) ?? [];
    if (
      appointmentForRegisterStep(current, company, 'prepare')?.uuid !== expected ||
      !latest.current.holdings.some((row) => row.member === holding.member && row.token === holding.token)
    )
      throw createUserFriendlyError('Refresh your preparation appointment and the shareholder’s holding.');
  };
  const config = (ledovaSubmissionGuard: () => void) => ({ ...session?.requestConfig(), ledovaSubmissionGuard });
  const query = useQuery({
    queryKey: [...memberDocumentsKey(owner, company), member],
    enabled: authorised && !readsPaused,
    queryFn: () =>
      readEveryPage(async (page) => {
        check();
        const result = await getRegisterMemberDocuments(apiClient, { company, member, page }, config(check));
        check();
        return result;
      }),
    ...READ_TIMING,
    refetchOnMount: 'always',
  });
  const ready = authorised && query.isSuccess && query.fetchStatus === 'idle';
  const describe = (document: RegisterMemberDocument) => {
    const holding = holdings.find((row) => row.member === document.member && row.token === document.token);
    return [REGISTER_MEMBER_DOCUMENT_CATEGORIES[document.category], holding?.label].filter(Boolean).join(' · ');
  };
  const blank = (): DocumentDraft => ({ id: newKey(), category: 'other', file: null });
  const chosen = !!editor?.documents.some((row) => row.file || row.evidence);
  const chooseHolding = (value: string) => {
    if (!editor || chosen || running.current || pending.current) return;
    const holding = holdings.find((row) => `${row.member}/${row.token}` === value);
    if (holding) setEditor({ ...editor, member: holding.member, token: holding.token });
  };
  const update = (documents: DocumentDraft[]) => {
    if (!editor || running.current || pending.current) return;
    if (error === FILE_REQUIRED && documents.some((row) => row.file)) setError('');
    const rows = documents.length ? documents : [blank()];
    setEditor((current) => (current === editor ? { ...editor, documents: rows } : current));
  };
  const open = () => {
    const first = holdings[0];
    if (!ready || !appointment || !first || running.current || pending.current) return;
    setError('');
    setEditor({ member: first.member, token: first.token, documents: [blank()] });
  };
  const close = () => {
    if (running.current || pending.current) return;
    setError('');
    setEditor(null);
  };
  const save = async () => {
    if (running.current || !editor) return;
    running.current = true;
    setBusy(true);
    setError('');
    let refused = false;
    const checkRefusal = (failure: unknown): never => {
      const status = failureStatus(failure);
      refused = status !== undefined && status >= 400 && status < 500;
      throw failure;
    };
    try {
      check();
      let requestSet = pending.current;
      if (!requestSet) {
        if (!appointment) throw createUserFriendlyError('Current preparation access is required to add documents.');
        checkPreparation(appointment.uuid, editor);
        const documents = editor.documents.filter((row) => row.file);
        if (!documents.length) throw createUserFriendlyError(FILE_REQUIRED);
        requestSet = { ...editor, documents, appointment: appointment.uuid };
        pending.current = requestSet;
        setHeld(true);
      }
      for (const document of requestSet.documents) {
        let request = requests.current.get(document.id);
        let receipt: RegisterMemberDocument | undefined;
        if (request) {
          const { data } = await getRegisterMemberDocuments(
            apiClient,
            { company, member: request.member, token: request.token, idempotencyKey: request.idempotencyKey },
            config(check),
          );
          check();
          receipt = data.results.find((row) => isRegisterMemberDocumentReceipt(row, request!));
          if (!receipt && data.results.length)
            throw createUserFriendlyError('The original document receipt did not match. Recover the original save.');
        }
        if (!receipt) {
          checkPreparation(requestSet.appointment, requestSet);
          if (!request) {
            const file = document.file!;
            let upload = uploads.current.get(document.id);
            if (upload?.file !== file || upload.appointment !== requestSet.appointment) {
              upload = { file, appointment: requestSet.appointment, key: newKey() };
              uploads.current.set(document.id, upload);
            }
            const uploadRequest = {
              companyId: company,
              appointment: requestSet.appointment,
              kind: 'supporting' as const,
              idempotencyKey: upload.key,
            };
            const checkUpload = () => checkPreparation(requestSet!.appointment, requestSet!);
            if (!upload.receipt) {
              const { data } = await uploadRegisterEvidence(
                apiClient,
                { ...uploadRequest, file },
                config(checkUpload),
              ).catch(checkRefusal);
              checkUpload();
              if (!isRegisterEvidenceReceipt(data, uploadRequest, file.size))
                throw createUserFriendlyError('The document upload could not be confirmed. Recover the original save.');
              upload.receipt = data;
            }
            request = {
              companyId: company,
              member: requestSet.member,
              token: requestSet.token,
              evidence: upload.receipt.uuid,
              category: document.category,
              appointment: requestSet.appointment,
              idempotencyKey: newKey(),
            };
            requests.current.set(document.id, request);
          }
          const checkWrite = () => checkPreparation(requestSet!.appointment, requestSet!);
          const { data } = await createRegisterMemberDocument(apiClient, request, config(checkWrite)).catch(
            checkRefusal,
          );
          check();
          if (!isRegisterMemberDocumentReceipt(data, request))
            throw createUserFriendlyError('The document receipt could not be confirmed. Recover the original save.');
        }
        confirmed.current.add(document.id);
      }
      pending.current = null;
      requests.current.clear();
      uploads.current.clear();
      confirmed.current.clear();
      setHeld(false);
      setEditor(null);
      await client.invalidateQueries({ queryKey: memberDocumentsKey(owner, company) });
    } catch (failure) {
      try {
        guard();
        let message = failureSentence(failure, 'The documents could not be confirmed. Recover the original save.');
        if (refused) {
          pending.current = null;
          const completed = new Set(confirmed.current);
          if (completed.size)
            message = `${completed.size} ${completed.size === 1 ? 'document' : 'documents'} saved. Only unsaved files are shown. ${message}`;
          setEditor(
            (current) =>
              current && { ...current, documents: current.documents.filter((row) => !completed.has(row.id)) },
          );
          requests.current.clear();
          confirmed.current.clear();
          setHeld(false);
          void client.invalidateQueries({ queryKey: memberDocumentsKey(owner, company) });
        }
        if (mounted.current) setError(message);
      } catch {
        return;
      }
    } finally {
      running.current = false;
      if (mounted.current) setBusy(false);
    }
  };
  const download = async (document: RegisterMemberDocument) => {
    if (running.current || !ready) return;
    running.current = true;
    setBusy(true);
    setError('');
    try {
      check();
      const response = await downloadRegisterMemberDocumentFile(apiClient, document.uuid, {
        ...config(check),
        ...(files.responseType ? { responseType: files.responseType } : {}),
      });
      check();
      const file = downloadedFile(response);
      if (!file) throw createUserFriendlyError(DOWNLOAD_FAILED);
      await Promise.resolve(files.save(file.data, document.snapshot.name, file.type)).catch(() => {
        throw createUserFriendlyError(DOWNLOAD_FAILED);
      });
    } catch (failure) {
      try {
        guard();
        if (mounted.current) setError(failureSentence(failure, DOWNLOAD_FAILED));
      } catch {
        return;
      }
    } finally {
      running.current = false;
      if (mounted.current) setBusy(false);
    }
  };
  const remove = async (document: RegisterMemberDocument) => {
    if (running.current) return;
    if (!ready || !appointment) {
      setError('Refresh the documents and your preparation appointment, then try again.');
      return;
    }
    running.current = true;
    setBusy(true);
    setError('');
    const expected = appointment.uuid;
    const checkDeletion = () => {
      check();
      const current = client.getQueryData<NonNullable<typeof appointments.data>>(ownAppointmentsKey(owner)) ?? [];
      if (appointmentForRegisterStep(current, company, 'prepare')?.uuid !== expected)
        throw createUserFriendlyError('Refresh your preparation appointment before deleting documents.');
    };
    try {
      checkDeletion();
      const response = await deleteRegisterMemberDocument(apiClient, document.uuid, config(checkDeletion));
      check();
      if (response.status !== 204) throw createUserFriendlyError(DELETE_FAILED);
      await client.invalidateQueries({ queryKey: memberDocumentsKey(owner, company) });
    } catch (failure) {
      try {
        guard();
        void client.invalidateQueries({ queryKey: memberDocumentsKey(owner, company) });
        if (mounted.current) setError(failureSentence(failure, DELETE_FAILED));
      } catch {
        return;
      }
    } finally {
      running.current = false;
      if (mounted.current) setBusy(false);
    }
  };
  return {
    query,
    appointments,
    authorised,
    ready,
    appointment,
    editor,
    chooseHolding,
    chosen,
    update,
    describe,
    addReason: holdings.length ? undefined : 'Record a shareholding before adding documents.',
    busy,
    held,
    error,
    open,
    close,
    save,
    download,
    remove,
  };
}
