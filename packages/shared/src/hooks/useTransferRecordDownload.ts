import { downloadRegisterTransferFile } from '../services/register-transfers';
import type { RegisterTransfer } from '../types';
import type { FileDelivery } from '../utils/downloads';
import { useRecordFileDownload } from './useRecordFileDownload';
import type { OrderSubmissionSession } from './useSubmissionOwner';

export function useTransferRecordDownload(
  transfer: RegisterTransfer,
  check: () => void,
  files: FileDelivery,
  session?: OrderSubmissionSession,
) {
  return useRecordFileDownload<'authority' | 'instrument'>({
    guard: check,
    files,
    session,
    download: (apiClient, kind, config) => downloadRegisterTransferFile(apiClient, transfer.uuid, kind, config),
    snapshot: (kind) => (kind === 'authority' ? transfer.evidenceSnapshot : transfer.instrumentSnapshot),
    fallback: (kind) => `${kind}-${transfer.uuid}`,
  });
}
