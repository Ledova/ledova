import { downloadRegisterGrantFile } from '../services/register-grants';
import type { RegisterGrant } from '../types';
import type { FileDelivery } from '../utils/downloads';
import { useRecordFileDownload } from './useRecordFileDownload';
import type { OrderSubmissionSession } from './useSubmissionOwner';

export function useGrantRecordDownload(
  grant: RegisterGrant,
  guard: () => void,
  files: FileDelivery,
  session?: OrderSubmissionSession,
) {
  return useRecordFileDownload<'authority' | 'terms' | 'acceptance'>({
    guard,
    files,
    session,
    download: (apiClient, kind, config) => downloadRegisterGrantFile(apiClient, grant.uuid, kind, config),
    snapshot: (kind) =>
      kind === 'authority' ? grant.evidenceSnapshot : kind === 'terms' ? grant.termsSnapshot : grant.acceptanceSnapshot,
    fallback: (kind) => `${kind}-${grant.uuid}`,
  });
}
