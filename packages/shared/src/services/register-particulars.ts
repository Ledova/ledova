import type { AxiosInstance, AxiosRequestConfig } from 'axios';
import { COMPANY_TOKEN_ENDPOINTS } from '../constants/api';
import type {
  PaginatedResponse,
  RegisterParticularsChange,
  RegisterParticularsChangeQueryParams,
  RegisterParticularsEdit,
} from '../types';
import { arrayBufferConfig, blobConfig } from './files';

export const getRegisterParticularsChanges = (
  apiClient: AxiosInstance,
  params: RegisterParticularsChangeQueryParams = {},
  config: AxiosRequestConfig = {},
) =>
  apiClient.get<PaginatedResponse<RegisterParticularsChange>>(COMPANY_TOKEN_ENDPOINTS.REGISTER_PARTICULARS_CHANGES, {
    ...config,
    params,
  });

export const editRegisterParticulars = (
  apiClient: AxiosInstance,
  data: RegisterParticularsEdit,
  config: AxiosRequestConfig = {},
) => apiClient.post<RegisterParticularsChange>(COMPANY_TOKEN_ENDPOINTS.REGISTER_PARTICULARS_CHANGES, data, config);

export const downloadRegisterParticularsChangeFile = (
  apiClient: AxiosInstance,
  uuid: string,
  config: AxiosRequestConfig = {},
) =>
  config.responseType === 'arraybuffer'
    ? apiClient.get<ArrayBuffer>(
        COMPANY_TOKEN_ENDPOINTS.REGISTER_PARTICULARS_CHANGE_FILE(uuid),
        arrayBufferConfig(config),
      )
    : apiClient.get<Blob>(COMPANY_TOKEN_ENDPOINTS.REGISTER_PARTICULARS_CHANGE_FILE(uuid), blobConfig(config));
