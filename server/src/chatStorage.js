// Keeps chat history (messages + attachments) under CHAT_STORAGE_LIMIT_MB (default 200 MB).
//  - Over the limit, the oldest NOT pinned messages are deleted until usage is back to 90 % of the limit.
//  - Messages from the last 24 hours are never removed automatically.
//  - Pinned messages are never removed automatically. If only pinned messages are left over the limit,
//    the team leader sees a warning in the app and decides (removeOldest with includePinned).

const MB = 1024 * 1024;

export const LIMIT_BYTES = Math.max(0.01, Number(process.env.CHAT_STORAGE_LIMIT_MB) || 200) * MB;
const TARGET_BYTES = LIMIT_BYTES * 0.9;
/** Uploads are refused above this, so the free Atlas database (512 MB) never fills up. */
export const HARD_LIMIT_BYTES = LIMIT_BYTES * 1.25;
const KEEP_RECENT_MS = 24 * 60 * 60 * 1000;
const UNATTACHED_FILE_MS = 6 * 60 * 60 * 1000;

export const MAX_FILE_BYTES = 15 * MB;
export const CHUNK_BYTES = 3 * MB;

/** Rough stored size of a message: its text, some metadata, and its attachment. */
export function messageBytes(text, attachment) {
  return Buffer.byteLength(text, 'utf8') + 400 + (attachment?.size || 0);
}

export async function storageStatus(store) {
  const u = await store.messages.usage();
  return {
    usedBytes: u.total,
    limitBytes: LIMIT_BYTES,
    messageCount: u.count,
    pinnedBytes: u.pinned,
    pinnedCount: u.pinnedCount,
    // Over the limit even though every old unpinned message is gone: the leader must decide about pinned ones.
    needsReview: u.total > LIMIT_BYTES && u.pinnedCount > 0,
  };
}

export async function removeMessages(store, list) {
  for (const m of list) if (m.attachment?.id) await store.files.remove(m.attachment.id);
  if (list.length) await store.messages.removeMany(list.map((m) => m._id));
}

async function removeOldestUntil(store, total, target, pinned) {
  let deleted = 0;
  const olderThan = new Date(Date.now() - KEEP_RECENT_MS);
  while (total > target) {
    const batch = await store.messages.oldest(100, { pinned, olderThan });
    if (!batch.length) break;
    const take = [];
    for (const m of batch) {
      if (total <= target) break;
      take.push(m);
      total -= m.bytes ?? 500;
    }
    await removeMessages(store, take);
    deleted += take.length;
  }
  return { total, deleted };
}

/**
 * Called after every new message or upload. Removes old unpinned messages when over the limit.
 * With includePinned (team leader confirmed), old pinned messages may be removed too.
 */
export async function enforceLimit(store, { includePinned = false } = {}) {
  let { total } = await store.messages.usage();
  if (total <= LIMIT_BYTES && !includePinned) return { deleted: 0, deletedPinned: 0 };

  const target = TARGET_BYTES;
  const first = await removeOldestUntil(store, total, target, false);
  total = first.total;
  let deletedPinned = 0;
  if (includePinned && total > target) {
    const second = await removeOldestUntil(store, total, target, true);
    deletedPinned = second.deleted;
  }
  if (first.deleted || deletedPinned) {
    console.log(`[chat] storage limit: removed ${first.deleted} old messages and ${deletedPinned} pinned messages`);
  }
  return { deleted: first.deleted, deletedPinned };
}

/** Delete uploads that were never attached to a message (cancelled or failed). */
export async function removeUnattachedFiles(store) {
  const stale = await store.files.unattached(new Date(Date.now() - UNATTACHED_FILE_MS));
  for (const f of stale) await store.files.remove(f._id);
}
