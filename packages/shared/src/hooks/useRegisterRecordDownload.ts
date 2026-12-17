import { downloadRegisterImportFile } from '../services/register-imports';
import { downloadRegisterParticularsChangeFile } from '../services/register-particulars';
import type { RegisterImport, RegisterParticularsChange } from '../types';
import type { FileDelivery } from '../utils/downloads';
import { useRecordFileDownload } from './useRecordFileDownload';
import type { OrderSubmissionSession } from './useSubmissionOwner';

export function useImportRecordDownload(
  proposal: RegisterImport,
  check: () => void,
  files: FileDelivery,
  session?: OrderSubmissionSession,
) {
  return useRecordFileDownload<'register' | 'asic'>({
    guard: check,
    files,
    session,
    download: (apiClient, copy, config) => downloadRegisterImportFile(apiClient, proposal.uuid, copy, config),
    snapshot: (copy) => (copy === 'asic' ? proposal.asicSnapshot : proposal.evidenceSnapshot),
    fallback: (copy) => `${copy === 'asic' ? 'asic-extract' : 'register-import'}-${proposal.uuid}`,
  });
}

export function useParticularsRecordDownload(
  change: RegisterParticularsChange,
  check: () => void,
  files: FileDelivery,
  session?: OrderSubmissionSession,
) {
  return useRecordFileDownload<void>({
    guard: check,
    files,
    session,
    download: (apiClient, _copy, config) => downloadRegisterParticularsChangeFile(apiClient, change.uuid, config),
    snapshot: () => change.evidenceSnapshot,
    fallback: () => `particulars-change-${change.uuid}`,
  });
}
