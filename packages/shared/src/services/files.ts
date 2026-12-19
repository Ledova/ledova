import type { AxiosInstance, AxiosRequestConfig } from 'axios';

export function arrayBufferConfig(config: AxiosRequestConfig) {
  return { ...config, responseType: 'arraybuffer' as const };
}

function blobConfig(config: AxiosRequestConfig) {
  return { ...config, responseType: 'blob' as const };
}

export function getFile(apiClient: AxiosInstance, url: string, config: AxiosRequestConfig) {
  return config.responseType === 'arraybuffer'
    ? apiClient.get<ArrayBuffer>(url, arrayBufferConfig(config))
    : apiClient.get<Blob>(url, blobConfig(config));
}

export function postFile(apiClient: AxiosInstance, url: string, data: unknown, config: AxiosRequestConfig) {
  return config.responseType === 'arraybuffer'
    ? apiClient.post<ArrayBuffer>(url, data, arrayBufferConfig(config))
    : apiClient.post<Blob>(url, data, blobConfig(config));
}
