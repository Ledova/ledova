import { useRef } from 'react';
import type { AxiosRequestConfig } from 'axios';
import { uploadRegisterEvidence } from '../services/register-commands';
import type { RegisterDocumentFile, RegisterEvidence } from '../types';
import { createUserFriendlyError, failureStatus } from '../utils/errors';
import { isRegisterEvidenceReceipt } from '../utils/register-commands';
import { useApiClient } from './useApiClient';

type Uploaded = { file: RegisterDocumentFile; appointment: string; key: string; receipt: RegisterEvidence | null };

export function useRegisterEvidenceUploads<K extends string>(
  company: string,
  appointment: string,
  newKey: () => string,
  config: () => AxiosRequestConfig,
  check: () => void,
) {
  const apiClient = useApiClient();
  const uploads = useRef<Partial<Record<K, Uploaded>>>({});
  return async (kind: K, file: RegisterDocumentFile) => {
    const previous = uploads.current[kind];
    const same = previous?.file === file && previous.appointment === appointment;
    if (same && previous.receipt) return previous.receipt;
    const key = same ? previous.key : newKey();
    uploads.current[kind] = { file, appointment, key, receipt: null };
    const request = {
      companyId: company,
      appointment,
      kind: kind === 'authority' ? ('authority' as const) : ('supporting' as const),
      idempotencyKey: key,
    };
    check();
    const { data } = await uploadRegisterEvidence(apiClient, { ...request, file }, config()).catch((failure) => {
      if (failureStatus(failure) === 409) delete uploads.current[kind];
      throw failure;
    });
    check();
    if (!isRegisterEvidenceReceipt(data, request, file.size)) {
      delete uploads.current[kind];
      throw createUserFriendlyError('The uploaded document could not be confirmed. Upload it again.');
    }
    uploads.current[kind] = { file, appointment, key, receipt: data };
    return data;
  };
}
