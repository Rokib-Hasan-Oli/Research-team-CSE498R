import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'node:url';
import { DB_NAME, MONGODB_URI, passwordError } from '../config.js';
import { DEFAULT_PASSWORD, MEMBERS } from '../members.js';
import { createFileStore } from './fileStore.js';
import { createMongoStore } from './mongoStore.js';

export const DATA_FILE = fileURLToPath(new URL('../../data/db.json', import.meta.url));

export async function createStore() {
  if (MONGODB_URI) {
    try {
      const store = await createMongoStore(MONGODB_URI, DB_NAME);
      console.log(`[db] Connected to MongoDB (database "${DB_NAME}")`);
      return store;
    } catch (err) {
      throw new Error(
        `Could not connect to MongoDB: ${err.message}. Check MONGODB_URI, the database user/password, and Atlas > Network Access (allow your IP or 0.0.0.0/0).`,
      );
    }
  }
  // Vercel functions have no lasting disk, so the local file store would lose data.
  if (process.env.VERCEL) {
    throw new Error('MONGODB_URI is not set. Add it in Vercel > Project > Settings > Environment Variables, then redeploy.');
  }
  console.warn(`[db] MONGODB_URI is empty: using local file storage at ${DATA_FILE}`);
  return createFileStore(DATA_FILE);
}

/** Create any account from members.js that does not exist yet. */
export async function seedMembers(store) {
  const err = passwordError(DEFAULT_PASSWORD);
  if (err) throw new Error(`DEFAULT_PASSWORD: ${err}`);
  let hash;
  for (const m of MEMBERS) {
    const id = m.id.toLowerCase();
    if (await store.users.get(id)) continue;
    hash ||= await bcrypt.hash(DEFAULT_PASSWORD, 10);
    await store.users.create({
      _id: id,
      name: m.name,
      member: m.member,
      passwordHash: hash,
      mustChangePassword: true,
      createdAt: new Date(),
      lastSeenAt: null,
    });
    console.log(`[db] Created account "${id}" (${m.member})`);
  }
}
