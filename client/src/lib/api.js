// Set VITE_API_URL only when the API runs on a different domain than the website.
const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

let token = null;
try {
  token = localStorage.getItem('token');
} catch {}

export function getToken() {
  return token;
}

export function setToken(t) {
  token = t;
  try {
    if (t) localStorage.setItem('token', t);
    else localStorage.removeItem('token');
  } catch {}
}

async function rawFetch(path, init) {
  const headers = { ...(init.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  let res;
  try {
    res = await fetch(`${BASE}/api${path}`, { ...init, headers });
  } catch {
    throw new Error('Cannot reach the server. Check your connection.');
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && token) window.dispatchEvent(new Event('auth:expired'));
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return res;
}

/** PUT raw bytes (used for file upload pieces). */
export async function apiUpload(path, blob) {
  await rawFetch(path, { method: 'PUT', headers: { 'Content-Type': 'application/octet-stream' }, body: blob });
}

/** GET raw bytes (used for file download pieces). */
export async function apiBinary(path) {
  const res = await rawFetch(path, { method: 'GET' });
  return res.arrayBuffer();
}

export async function api(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  let res;
  try {
    res = await fetch(`${BASE}/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error('Cannot reach the server. Check your connection.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token && path !== '/auth/login') {
      window.dispatchEvent(new Event('auth:expired'));
    }
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}
