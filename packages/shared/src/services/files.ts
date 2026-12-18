import type { AxiosRequestConfig } from 'axios';

export function arrayBufferConfig(config: AxiosRequestConfig) {
  return { ...config, responseType: 'arraybuffer' as const };
}

export function blobConfig(config: AxiosRequestConfig) {
  return { ...config, responseType: 'blob' as const };
}
