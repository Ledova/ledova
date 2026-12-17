import { downloadRegisterAllotmentFile } from '../services/register-allotments';
import type { RegisterAllotment } from '../types';
import type { FileDelivery } from '../utils/downloads';
import { useRecordFileDownload } from './useRecordFileDownload';
import type { OrderSubmissionSession } from './useSubmissionOwner';

export function useAllotmentRecordDownload(
  allotment: RegisterAllotment,
  guard: () => void,
  files: FileDelivery,
  session?: OrderSubmissionSession,
) {
  return useRecordFileDownload<'authority' | 'agreement' | 'receipt'>({
    guard,
    files,
    session,
    download: (apiClient, kind, config) => downloadRegisterAllotmentFile(apiClient, allotment.uuid, kind, config),
    snapshot: (kind) =>
      kind === 'authority'
        ? allotment.evidenceSnapshot
        : kind === 'agreement'
          ? allotment.agreement.evidenceSnapshot
          : allotment.contribution.evidenceSnapshot,
    fallback: (kind) => `${kind}-${allotment.uuid}`,
  });
}
