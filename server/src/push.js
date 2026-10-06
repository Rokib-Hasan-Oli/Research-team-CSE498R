// Web push notifications for new chat messages (phone and desktop, even when the site is closed).
// Needs VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY (create them with: npx web-push generate-vapid-keys).
// Without them, push is off and the app still shows in-app notifications while it is open.
import crypto from 'node:crypto';
import webpush from 'web-push';

const PUBLIC_KEY = (process.env.VAPID_PUBLIC_KEY || '').trim();
const PRIVATE_KEY = (process.env.VAPID_PRIVATE_KEY || '').trim();
const SUBJECT = (process.env.VAPID_SUBJECT || 'mailto:noreply@example.com').trim();

export const PUSH_ENABLED = !!(PUBLIC_KEY && PRIVATE_KEY);
export const PUSH_PUBLIC_KEY = PUBLIC_KEY;

if (PUSH_ENABLED) {
  try {
    webpush.setVapidDetails(SUBJECT, PUBLIC_KEY, PRIVATE_KEY);
  } catch (err) {
    console.error(`[push] VAPID keys are not valid: ${err.message}`);
  }
}

export const subscriptionId = (endpoint) => crypto.createHash('sha256').update(endpoint).digest('hex').slice(0, 40);

const SEND_TIMEOUT_MS = 4000;

/**
 * Send one notification per subscription. `payloadFor(userId)` returns the payload for that user, or null to skip.
 * Subscriptions the push service no longer knows (404 / 410) are removed.
 */
export async function pushToUsers(store, payloadFor) {
  if (!PUSH_ENABLED) return;
  const subs = await store.push.list();
  const sends = subs.map(async (s) => {
    const payload = payloadFor(s.userId);
    if (!payload) return;
    try {
      await webpush.sendNotification(s.subscription, JSON.stringify(payload), { TTL: 6 * 3600, urgency: 'normal' });
    } catch (err) {
      if (err.statusCode === 404 || err.statusCode === 410) await store.push.remove(s._id);
      else console.warn(`[push] send failed (${err.statusCode || err.message})`);
    }
  });
  // Serverless functions stop when the response is sent, so wait (but never more than a few seconds).
  await Promise.race([Promise.allSettled(sends), new Promise((r) => setTimeout(r, SEND_TIMEOUT_MS))]);
}
