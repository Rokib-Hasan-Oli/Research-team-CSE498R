import { api, apiBinary, apiUpload } from './api.js';

export const MAX_FILE_BYTES = 15 * 1024 * 1024;
/** Images up to this size are shown inline in the chat; bigger ones are offered as a download. */
const INLINE_IMAGE_BYTES = 5 * 1024 * 1024;

export function fmtBytes(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

// SVG is left out on purpose: it can contain scripts.
export const isInlineImage = (att) => /^image\/(png|jpe?g|gif|webp|bmp)$/i.test(att.type || '') && att.size <= INLINE_IMAGE_BYTES;

/** Uploads a file in pieces (the server and Vercel accept up to ~4 MB per request). */
export async function uploadFile(file, onProgress) {
  if (!file.size) throw new Error('That file is empty.');
  if (file.size > MAX_FILE_BYTES) {
    throw new Error(`“${file.name}” is ${fmtBytes(file.size)}. Files can be at most 15 MB.`);
  }
  const meta = await api('/files', {
    method: 'POST',
    body: { name: file.name, type: file.type || 'application/octet-stream', size: file.size },
  });
  for (let n = 0; n < meta.chunkCount; n++) {
    await apiUpload(`/files/${meta.id}/chunks/${n}`, file.slice(n * meta.chunkSize, (n + 1) * meta.chunkSize));
    onProgress?.((n + 1) / meta.chunkCount);
  }
  const d = await api(`/files/${meta.id}/complete`, { method: 'POST' });
  return d.file;
}

const cache = new Map();

/**
 * Downloads an attachment and returns a local blob: URL (cached).
 * asDownload stores it as a plain binary file so the browser saves it instead of opening it.
 */
export function fileUrl(att, { asDownload = false } = {}) {
  const key = `${att.id}:${asDownload ? 'dl' : 'view'}`;
  if (!cache.has(key)) {
    const p = (async () => {
      const meta = await api(`/files/${att.id}`);
      const parts = [];
      for (let n = 0; n < meta.chunkCount; n++) parts.push(await apiBinary(`/files/${att.id}/chunks/${n}`));
      const type = asDownload ? 'application/octet-stream' : att.type || 'application/octet-stream';
      return URL.createObjectURL(new Blob(parts, { type }));
    })();
    p.catch(() => cache.delete(key));
    cache.set(key, p);
  }
  return cache.get(key);
}

export async function downloadAttachment(att) {
  const url = await fileUrl(att, { asDownload: true });
  const a = document.createElement('a');
  a.href = url;
  a.download = att.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
