import dns from 'node:dns';
import { Binary, MongoClient } from 'mongodb';

// Messages saved before sizes were tracked count as this many bytes.
const DEFAULT_BYTES = 500;

export async function createMongoStore(uri, dbName) {
  // A small pool: on Vercel each running copy of the API opens its own connections.
  let client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000, maxPoolSize: 10 });
  try {
    await client.connect();
  } catch (err) {
    // Some home/ISP DNS servers can't answer the "mongodb+srv" lookup; retry once with public DNS.
    if (!/querySrv|ENOTFOUND|ECONNREFUSED|ETIMEOUT/.test(err.message)) throw err;
    console.warn('[db] DNS lookup for Atlas failed, retrying with public DNS (8.8.8.8, 1.1.1.1)');
    dns.setServers(['8.8.8.8', '1.1.1.1']);
    client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000, maxPoolSize: 10 });
    await client.connect();
  }
  const db = client.db(dbName);
  const users = db.collection('users');
  const progress = db.collection('progress');
  const messages = db.collection('messages');
  const files = db.collection('files');
  const fileChunks = db.collection('fileChunks');

  await Promise.all([
    progress.createIndex({ userId: 1, week: 1 }, { unique: true }),
    messages.createIndex({ week: 1, createdAt: 1 }),
    messages.createIndex({ createdAt: 1 }),
    fileChunks.createIndex({ fileId: 1, n: 1 }),
  ]);

  const bytesOf = { $ifNull: ['$bytes', DEFAULT_BYTES] };

  return {
    kind: 'mongodb',
    close: () => client.close(),

    users: {
      list: () => users.find().toArray(),
      get: (id) => users.findOne({ _id: id }),
      create: (u) => users.insertOne(u),
      update: (id, patch) => users.updateOne({ _id: id }, { $set: patch }),
    },

    progress: {
      list: () => progress.find({}, { projection: { _id: 0 } }).toArray(),
      setStep(userId, week, stepId, done) {
        const now = new Date();
        const update = done
          ? { $set: { [`steps.${stepId}`]: now, updatedAt: now } }
          : { $unset: { [`steps.${stepId}`]: '' }, $set: { updatedAt: now } };
        return progress.updateOne({ userId, week }, update, { upsert: true });
      },
      setStatus: (userId, week, { blocked, note }) =>
        progress.updateOne(
          { userId, week },
          { $set: { blocked, note, updatedAt: new Date() } },
          { upsert: true },
        ),
    },

    messages: {
      /** Newest `limit` messages (optionally one week, optionally older than `before`), oldest first. */
      async list({ week, limit, before, pinned }) {
        const q = {};
        if (week) q.week = week;
        if (pinned) q.pinned = true;
        if (before) q.createdAt = { $lt: new Date(before) };
        const rows = await messages.find(q).sort({ createdAt: -1 }).limit(limit).toArray();
        return rows.reverse();
      },
      async usage() {
        const [r] = await messages
          .aggregate([
            {
              $group: {
                _id: null,
                total: { $sum: bytesOf },
                count: { $sum: 1 },
                pinned: { $sum: { $cond: [{ $eq: ['$pinned', true] }, bytesOf, 0] } },
                pinnedCount: { $sum: { $cond: [{ $eq: ['$pinned', true] }, 1, 0] } },
              },
            },
          ])
          .toArray();
        return { total: r?.total || 0, count: r?.count || 0, pinned: r?.pinned || 0, pinnedCount: r?.pinnedCount || 0 };
      },
      /** Oldest messages created before `olderThan`, pinned or not pinned. */
      oldest: (limit, { pinned, olderThan }) =>
        messages
          .find({ pinned: pinned ? true : { $ne: true }, createdAt: { $lt: olderThan } })
          .sort({ createdAt: 1 })
          .limit(limit)
          .toArray(),
      removeMany: (ids) => messages.deleteMany({ _id: { $in: ids } }),
      summary: () =>
        messages
          .aggregate([
            { $sort: { createdAt: 1 } },
            {
              $group: {
                _id: '$week',
                count: { $sum: 1 },
                lastAt: { $last: '$createdAt' },
                lastBy: { $last: '$userId' },
              },
            },
          ])
          .toArray()
          .then((rows) => rows.map((r) => ({ week: r._id, count: r.count, lastAt: r.lastAt, lastBy: r.lastBy }))),
      mentioning: (userId, limit) =>
        messages
          .find({ userId: { $ne: userId }, $or: [{ 'mentions.id': userId }, { mentionAll: true }] })
          .sort({ createdAt: -1 })
          .limit(limit)
          .toArray(),
      get: (id) => messages.findOne({ _id: id }),
      add: (m) => messages.insertOne(m),
      update: (id, patch) => messages.updateOne({ _id: id }, { $set: patch }),
      remove: (id) => messages.deleteOne({ _id: id }),
    },

    // Chat attachments, stored in 3 MB pieces (Vercel limits one request to 4.5 MB).
    files: {
      create: (meta) => files.insertOne(meta),
      get: (id) => files.findOne({ _id: id }),
      update: (id, patch) => files.updateOne({ _id: id }, { $set: patch }),
      putChunk: (id, n, buf) =>
        fileChunks.updateOne(
          { _id: `${id}:${n}` },
          { $set: { fileId: id, n, size: buf.length, data: new Binary(buf) } },
          { upsert: true },
        ),
      async getChunk(id, n) {
        const doc = await fileChunks.findOne({ _id: `${id}:${n}` });
        return doc ? Buffer.from(doc.data.read(0, doc.data.length())) : null;
      },
      /** [{ n, size }] of the pieces received so far. */
      chunkSizes: (id) => fileChunks.find({ fileId: id }, { projection: { n: 1, size: 1, _id: 0 } }).toArray(),
      async remove(id) {
        await fileChunks.deleteMany({ fileId: id });
        await files.deleteOne({ _id: id });
      },
      /** Uploads never attached to a message (cancelled or failed), older than `before`. */
      unattached: (before) => files.find({ messageId: null, createdAt: { $lt: before } }).toArray(),
    },
  };
}
