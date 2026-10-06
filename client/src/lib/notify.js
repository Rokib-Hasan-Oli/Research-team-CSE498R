// Browser notifications: the service worker (public/sw.js), permission, and web push subscriptions.
import { api } from './api.js';

export const notifySupported = () => typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator;
export const pushSupported = () => notifySupported() && 'PushManager' in window;
export const permission = () => (notifySupported() ? Notification.permission : 'unsupported');

export function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

const ready = () => (navigator.serviceWorker ? navigator.serviceWorker.ready : Promise.reject(new Error('No service worker')));

function base64ToBytes(base64) {
  const pad = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export async function currentSubscription() {
  if (!pushSupported()) return null;
  try {
    const reg = await ready();
    return await reg.pushManager.getSubscription();
  } catch {
    return null;
  }
}

/**
 * Ask for permission and subscribe this device to push (if the server has VAPID keys).
 * Returns 'push' (works when the site is closed), 'local' (only while the site is open) or 'denied'.
 */
export async function enableNotifications() {
  if (!notifySupported()) throw new Error('This browser does not support notifications.');
  const result = await Notification.requestPermission();
  if (result !== 'granted') return 'denied';
  await syncPush();
  return (await currentSubscription()) ? 'push' : 'local';
}

/** Make sure this device's push subscription is saved for the logged-in member. */
export async function syncPush() {
  if (!pushSupported() || Notification.permission !== 'granted') return false;
  try {
    const { enabled, publicKey } = await api('/push/key');
    if (!enabled) return false;
    const reg = await ready();
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64ToBytes(publicKey) });
    await api('/push/subscribe', { method: 'POST', body: { subscription: sub.toJSON() } });
    return true;
  } catch {
    return false;
  }
}

export async function disableNotifications() {
  const sub = await currentSubscription();
  if (!sub) return;
  try {
    await api('/push/unsubscribe', { method: 'POST', body: { endpoint: sub.endpoint } });
  } catch {}
  await sub.unsubscribe().catch(() => {});
}

/** A notification shown by the page itself (used while the site is open but in the background). */
export async function showLocalNotification(title, body, url = '/chat', tag = 'chat') {
  if (!notifySupported() || Notification.permission !== 'granted') return;
  const options = { body, icon: '/icon-192.png', badge: '/icon-192.png', tag, data: { url } };
  try {
    const reg = await ready();
    await reg.showNotification(title, options);
  } catch {
    try {
      const n = new Notification(title, options);
      n.onclick = () => {
        window.focus();
        window.location.assign(url);
      };
    } catch {}
  }
}

/** Number on the installed app icon (Chrome / Edge / Android when installed as an app). */
export function setAppBadge(count) {
  try {
    if (count > 0) navigator.setAppBadge?.(count);
    else navigator.clearAppBadge?.();
  } catch {}
}
