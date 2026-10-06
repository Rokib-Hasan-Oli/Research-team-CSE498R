// Local JSON-file storage with the same methods as mongoStore.js.
// Used only when MONGODB_URI is empty, so the app runs before the Atlas database is connected.
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const DEFAULT_BYTES = 500;

export function createFileStore(file) {
  mkdirSync(dirname(file), { recursive: true });
  // Attachment pieces are kept as files next to db.json: data/files/<fileId>/<n>.bin
  const filesDir = join(dirname(file), 'files');
  let data = { users: [], progress: [], messages: [], files: [], tasks: [], board: [], meta: [], push: [] };
  let mtime = 0;

  // Reload if another process (e.g. the reset-password script) changed the file.
  function sync() {
    if (!existsSync(file)) return;
    const m = statSync(file).mtimeMs;
    if (m !== mtime) {
      data = JSON.parse(readFileSync(file, 'utf8'));
      for (const k of ['files', 'tasks', 'board', 'meta', 'push']) data[k] ||= [];
      mtime = m;
    }
  }

  function save() {
    writeFileSync(`${file}.tmp`, JSON.stringify(data, null, 1));
    renameSync(`${file}.tmp`, file);
    mtime = statSync(file).mtimeMs;
  }

  sync();

  const clone = (x) => (x == null ? null : structuredClone(x));
  const now = () => new Date().toISOString();

  const toStored = (doc) => ({ ...structuredClone(doc), ...(doc.createdAt instanceof Date ? { createdAt: doc.createdAt.toISOString() } : {}) });

  /** list / get / add / update / remove on one array of documents with an _id. */
  function simpleCollection(name) {
    return {
      list: async () => clone(data[name]),
      get: async (id) => clone(data[name].find((x) => x._id === id)),
      async add(doc) {
        data[name].push(toStored(doc));
        save();
      },
      async update(id, patch) {
        const x = data[name].find((d) => d._id === id);
        if (x) {
          Object.assign(x, structuredClone(patch));
          save();
        }
      },
      async remove(id) {
        data[name] = data[name].filter((d) => d._id !== id);
        save();
      },
    };
  }

  function progressRow(userId, week) {
    let row = data.progress.find((p) => p.userId === userId && p.week === week);
    if (!row) {
      row = { userId, week, steps: {} };
      data.progress.push(row);
    }
    return row;
  }

  const store = {
    kind: 'file',
    close: async () => {},

    users: {
      list: async () => clone(data.users),
      get: async (id) => clone(data.users.find((u) => u._id === id)),
      async create(u) {
        data.users.push(structuredClone(u));
        save();
      },
      async update(id, patch) {
        const u = data.users.find((x) => x._id === id);
        if (u) {
          Object.assign(u, structuredClone(patch));
          save();
        }
      },
    },

    progress: {
      list: async () => clone(data.progress),
      async setStep(userId, week, stepId, done) {
        const row = progressRow(userId, week);
        row.steps ||= {};
        if (done) row.steps[stepId] = now();
        else delete row.steps[stepId];
        row.updatedAt = now();
        save();
      },
      async setStatus(userId, week, { blocked, note }) {
        const row = progressRow(userId, week);
        Object.assign(row, { blocked, note, updatedAt: now() });
        save();
      },
    },

    messages: {
      async list({ week, limit, before, pinned }) {
        const rows = data.messages.filter(
          (m) => (!week || m.week === week) && (!pinned || m.pinned) && (!before || new Date(m.createdAt) < new Date(before)),
        );
        return clone(rows.slice(-limit));
      },
      async usage() {
        const out = { total: 0, count: 0, pinned: 0, pinnedCount: 0 };
        for (const m of data.messages) {
          const b = m.bytes ?? DEFAULT_BYTES;
          out.total += b;
          out.count += 1;
          if (m.pinned) {
            out.pinned += b;
            out.pinnedCount += 1;
          }
        }
        return out;
      },
      async oldest(limit, { pinned, olderThan }) {
        const rows = data.messages.filter((m) => !!m.pinned === !!pinned && new Date(m.createdAt) < olderThan);
        return clone(rows.slice(0, limit));
      },
      async removeMany(ids) {
        const set = new Set(ids);
        data.messages = data.messages.filter((m) => !set.has(m._id));
        save();
      },
      async summary() {
        const byWeek = new Map();
        for (const m of data.messages) {
          const s = byWeek.get(m.week) || { week: m.week, count: 0 };
          s.count += 1;
          s.lastAt = m.createdAt;
          s.lastBy = m.userId;
          byWeek.set(m.week, s);
        }
        return [...byWeek.values()];
      },
      async mentioning(userId, limit) {
        const hits = data.messages.filter(
          (m) => m.userId !== userId && (m.mentionAll || (m.mentions || []).some((x) => x.id === userId)),
        );
        return clone(hits.slice(-limit).reverse());
      },
      get: async (id) => clone(data.messages.find((m) => m._id === id)),
      async add(m) {
        data.messages.push({ ...structuredClone(m), createdAt: m.createdAt.toISOString() });
        save();
      },
      async update(id, patch) {
        const m = data.messages.find((x) => x._id === id);
        if (m) {
          Object.assign(m, structuredClone(patch));
          save();
        }
      },
      async remove(id) {
        data.messages = data.messages.filter((m) => m._id !== id);
        save();
      },
    },

    tasks: simpleCollection('tasks'),
    push: {
      list: async () => clone(data.push),
      async save(doc) {
        data.push = data.push.filter((d) => d._id !== doc._id);
        data.push.push(toStored(doc));
        save();
      },
      async remove(id) {
        data.push = data.push.filter((d) => d._id !== id);
        save();
      },
    },
    board: {
      ...simpleCollection('board'),
      async addMany(items) {
        for (const item of items) data.board.push(toStored(item));
        save();
      },
      async updateWhere(query, patch) {
        for (const item of data.board) {
          if (Object.entries(query).every(([k, v]) => item[k] === v)) Object.assign(item, structuredClone(patch));
        }
        save();
      },
    },
    meta: {
      list: async () => clone(data.meta),
      get: async (id) => clone(data.meta.find((m) => m._id === id)),
      async set(id, doc) {
        const found = data.meta.find((m) => m._id === id);
        if (found) Object.assign(found, structuredClone(doc));
        else data.meta.push({ _id: id, ...structuredClone(doc) });
        save();
      },
    },

    files: {
      async create(meta) {
        data.files.push({ ...structuredClone(meta), createdAt: meta.createdAt.toISOString() });
        save();
      },
      get: async (id) => clone(data.files.find((f) => f._id === id)),
      async update(id, patch) {
        const f = data.files.find((x) => x._id === id);
        if (f) {
          Object.assign(f, structuredClone(patch));
          save();
        }
      },
      async putChunk(id, n, buf) {
        mkdirSync(join(filesDir, id), { recursive: true });
        writeFileSync(join(filesDir, id, `${n}.bin`), buf);
      },
      async getChunk(id, n) {
        const p = join(filesDir, id, `${n}.bin`);
        return existsSync(p) ? readFileSync(p) : null;
      },
      async chunkSizes(id) {
        const dir = join(filesDir, id);
        if (!existsSync(dir)) return [];
        return readdirSync(dir).map((name) => ({ n: Number(name.split('.')[0]), size: statSync(join(dir, name)).size }));
      },
      async remove(id) {
        rmSync(join(filesDir, id), { recursive: true, force: true });
        data.files = data.files.filter((f) => f._id !== id);
        save();
      },
      unattached: async (before) => clone(data.files.filter((f) => !f.messageId && new Date(f.createdAt) < before)),
    },
  };

  for (const ns of ['users', 'progress', 'messages', 'files', 'tasks', 'board', 'meta', 'push']) {
    for (const [name, fn] of Object.entries(store[ns])) {
      store[ns][name] = (...args) => {
        sync();
        return fn(...args);
      };
    }
  }
  return store;
}
