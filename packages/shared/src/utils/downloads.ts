export interface FileDelivery {
  responseType?: 'arraybuffer';
  save: (data: Blob | ArrayBuffer, name: string, type: string) => unknown;
}

interface DownloadedFile {
  data: Blob | ArrayBuffer;
  type: string;
  size: number;
}

export function downloadedFile(response: { data?: unknown; headers?: unknown }): DownloadedFile | null {
  const { data } = response;
  if (data instanceof Blob) return data.size > 0 ? { data, type: data.type, size: data.size } : null;
  if (!(data instanceof ArrayBuffer) || !data.byteLength) return null;
  const type = (response.headers as Record<string, unknown> | undefined)?.['content-type'];
  return { data, type: typeof type === 'string' ? type : '', size: data.byteLength };
}

export async function downloadedText(file: DownloadedFile) {
  return file.data instanceof Blob ? file.data.text() : new TextDecoder().decode(file.data);
}

export function retainedName(snapshot: unknown, fallback: string) {
  const name = (snapshot as { name?: unknown } | null)?.name;
  return typeof name === 'string' && name ? name : fallback;
}

export function saveDownload(
  response: { data?: unknown; headers?: unknown },
  files: FileDelivery,
  name: string,
  invalid: () => Error,
  verify: (type: string) => boolean = () => true,
) {
  const file = downloadedFile(response);
  if (!file || !verify(file.type)) throw invalid();
  return Promise.resolve(files.save(file.data, name, file.type)).catch((failure) => {
    const error = invalid();
    throw 'isUserFriendly' in error ? error : failure;
  });
}
