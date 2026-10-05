import { MongoClient } from 'mongodb';

export async function createMongoStore(uri, dbName) {
  // A small pool: on Vercel each running copy of the API opens its own connections.
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000, maxPoolSize: 10 });
  await client.connect();
  const db = client.db(dbName);
  const users = db.collection('users');
  const progress = db.collection('progress');
  const messages = db.collection('messages');

  await Promise.all([
    progress.createIndex({ userId: 1, week: 1 }, { unique: true }),
    messages.createIndex({ week: 1, createdAt: 1 }),
  ]);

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
      async list(week, limit) {
        const rows = await messages.find({ week }).sort({ createdAt: -1 }).limit(limit).toArray();
        return rows.reverse();
      },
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
  };
}
