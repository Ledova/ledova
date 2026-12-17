import { useMutation } from '@tanstack/react-query';
import type { AxiosInstance, AxiosRequestConfig } from 'axios';
import { downloadedFile, retainedName, type FileDelivery } from '../utils/downloads';
import { useApiClient } from './useApiClient';
import type { OrderSubmissionSession } from './useSubmissionOwner';

type DownloadResponse = { data?: unknown; headers?: unknown };

export function useRecordFileDownload<Kind>({
  guard,
  files,
  session,
  download,
  snapshot,
  fallback,
}: {
  guard: () => void;
  files: FileDelivery;
  session?: OrderSubmissionSession;
  download: (apiClient: AxiosInstance, kind: Kind, config: AxiosRequestConfig) => Promise<DownloadResponse>;
  snapshot: (kind: Kind) => unknown;
  fallback: (kind: Kind) => string;
}) {
  const apiClient = useApiClient();
  return useMutation({
    mutationFn: async (kind: Kind) => {
      guard();
      const response = await download(apiClient, kind, {
        ...session?.requestConfig(),
        ...(files.responseType ? { responseType: files.responseType } : {}),
        ledovaSubmissionGuard: guard,
      });
      guard();
      const file = downloadedFile(response);
      if (!file) throw new Error('The retained document could not be read.');
      await files.save(file.data, retainedName(snapshot(kind), fallback(kind)), file.type);
    },
  });
}
