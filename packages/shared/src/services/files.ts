import type { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios';

function arrayBufferConfig(config: AxiosRequestConfig) {
  return { ...config, responseType: 'arraybuffer' as const };
}

function blobConfig(config: AxiosRequestConfig) {
  return { ...config, responseType: 'blob' as const };
}

type BinaryResponse = Promise<AxiosResponse<ArrayBuffer>> | Promise<AxiosResponse<Blob>>;

export function binaryGet(apiClient: AxiosInstance, url: string, config: AxiosRequestConfig): BinaryResponse {
  return config.responseType === 'arraybuffer'
    ? apiClient.get<ArrayBuffer>(url, arrayBufferConfig(config))
    : apiClient.get<Blob>(url, blobConfig(config));
}

export function binaryPost(
  apiClient: AxiosInstance,
  url: string,
  data: unknown,
  config: AxiosRequestConfig,
): BinaryResponse {
  return config.responseType === 'arraybuffer'
    ? apiClient.post<ArrayBuffer>(url, data, arrayBufferConfig(config))
    : apiClient.post<Blob>(url, data, blobConfig(config));
}
