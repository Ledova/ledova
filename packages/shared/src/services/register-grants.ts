import type { AxiosInstance, AxiosRequestConfig } from 'axios';
import { COMPANY_TOKEN_ENDPOINTS } from '../constants/api';
import { REGISTER_GRANT_COPY } from '../constants/business/register-grants';
import { createUserFriendlyError } from '../utils/errors';
import type {
  PaginatedResponse,
  RegisterGrant,
  RegisterGrantDecideRequest,
  RegisterGrantDecisionPreview,
  RegisterGrantDecisionRequest,
  RegisterGrantPreparation,
  RegisterGrantQueryParams,
} from '../types';
import { binaryGet } from './files';

export const getRegisterGrants = (
  apiClient: AxiosInstance,
  params: RegisterGrantQueryParams = {},
  config: AxiosRequestConfig = {},
) => apiClient.get<PaginatedResponse<RegisterGrant>>(COMPANY_TOKEN_ENDPOINTS.REGISTER_GRANTS, { ...config, params });

export const prepareRegisterGrant = (
  apiClient: AxiosInstance,
  data: RegisterGrantPreparation,
  config: AxiosRequestConfig = {},
) => apiClient.post<RegisterGrant>(COMPANY_TOKEN_ENDPOINTS.REGISTER_GRANTS, data, config);

export const previewRegisterGrantDecision = async (
  apiClient: AxiosInstance,
  uuid: string,
  data: RegisterGrantDecisionRequest,
  config: AxiosRequestConfig = {},
) => {
  const response = await apiClient.post<RegisterGrantDecisionPreview>(
    COMPANY_TOKEN_ENDPOINTS.REGISTER_GRANT_PREVIEW(uuid),
    data,
    config,
  );
  if (
    !!response.data.completeIssue !== !!data.completeIssue ||
    (data.completeIssue &&
      (data.kind !== 'approve' || response.data.applyAppointment !== (data.applyAppointment ?? data.appointment)))
  )
    throw createUserFriendlyError(REGISTER_GRANT_COPY.PREVIEW_FAILED);
  return response;
};

export const decideRegisterGrant = (
  apiClient: AxiosInstance,
  uuid: string,
  data: RegisterGrantDecideRequest,
  config: AxiosRequestConfig = {},
) => apiClient.post<RegisterGrant>(COMPANY_TOKEN_ENDPOINTS.REGISTER_GRANT_DECIDE(uuid), data, config);

export const downloadRegisterGrantFile = (
  apiClient: AxiosInstance,
  uuid: string,
  kind: 'authority' | 'terms' | 'acceptance',
  config: AxiosRequestConfig = {},
) => {
  if (kind === 'authority') return binaryGet(apiClient, COMPANY_TOKEN_ENDPOINTS.REGISTER_GRANT_FILE(uuid), config);
  if (kind === 'terms') return binaryGet(apiClient, COMPANY_TOKEN_ENDPOINTS.REGISTER_GRANT_TERMS_FILE(uuid), config);
  return binaryGet(apiClient, COMPANY_TOKEN_ENDPOINTS.REGISTER_GRANT_ACCEPTANCE_FILE(uuid), config);
};

export const deleteRegisterGrant = (apiClient: AxiosInstance, uuid: string, config: AxiosRequestConfig = {}) =>
  apiClient.delete<void>(`${COMPANY_TOKEN_ENDPOINTS.REGISTER_GRANTS}${uuid}/`, config);
