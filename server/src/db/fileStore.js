// Local JSON-file storage with the same methods as mongoStore.js.
// Used only when MONGODB_URI is empty, so the app runs before the Atlas database is connected.
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export function createFileStore(file) {
  mkdirSync(dirname(file), { recursive: true });
  let data = { users: [], progress: [], messages: [] };
  let mtime = 0;

  // Reload if another process (e.g. the reset-password script) changed the file.
  function sync() {
    if (!existsSync(file)) return;
    const m = statSync(file).mtimeMs;
    if (m !== mtime) {
      data = JSON.parse(readFileSync(file, 'utf8'));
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
      async list(week, limit) {
        return clone(data.messages.filter((m) => m.week === week).slice(-limit));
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
  };

  for (const ns of ['users', 'progress', 'messages']) {
    for (const [name, fn] of Object.entries(store[ns])) {
      store[ns][name] = (...args) => {
        sync();
        return fn(...args);
      };
    }
  }
  return store;
}
