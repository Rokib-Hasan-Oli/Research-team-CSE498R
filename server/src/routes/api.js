import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import express, { Router } from 'express';
import { WEEK_COUNT } from '../../../shared/weeks.js';
import { publicUser, rateLimiter, requireAuth, signToken } from '../auth.js';
import {
  CHUNK_BYTES,
  enforceLimit,
  HARD_LIMIT_BYTES,
  MAX_FILE_BYTES,
  messageBytes,
  removeMessages,
  removeUnattachedFiles,
  storageStatus,
} from '../chatStorage.js';
import { passwordError } from '../config.js';
import { DEFAULT_PASSWORD } from '../members.js';
import { PLAN_STEP_IDS } from '../../../shared/plan.js';
import { finalIds, TEAM_ID } from '../workbook.js';
import { PUSH_ENABLED, PUSH_PUBLIC_KEY, pushToUsers, subscriptionId } from '../push.js';
import { researchRoutes, tickTarget } from './research.js';

const TAGS = new Set(['general', 'help', 'update', 'standup', 'resource']);
const TAG_LABEL = { help: 'Need help', update: 'Update', standup: 'Stand-up', resource: 'Resource' };
const MESSAGE_MAX = 2000;
const NAME_MAX = 30;

const bad = (res, error, status = 400) => res.status(status).json({ error });
const validWeek = (w) => Number.isInteger(w) && w >= 1 && w <= WEEK_COUNT;

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const ALL_RE = /(^|[^\p{L}\p{N}_])@(all|everyone|team)(?![\p{L}\p{N}_])/iu;

/** Find "@Name" or "@loginId" in a message. Longer names win, so "@Rafi Ahmed" is not also "@Rafi". */
function findMentions(text, users, authorId) {
  let rest = text;
  const found = [];
  const byLength = [...users].sort((a, b) => b.name.length - a.name.length);
  for (const u of byLength) {
    const re = new RegExp(`(^|[^\\p{L}\\p{N}_])@(${escapeRe(u.name)}|${escapeRe(u._id)})(?![\\p{L}\\p{N}_])`, 'iu');
    const m = rest.match(re);
    if (!m) continue;
    rest = rest.slice(0, m.index) + ' '.repeat(m[0].length) + rest.slice(m.index + m[0].length);
    if (u._id !== authorId) found.push({ id: u._id, name: u.name, member: u.member });
  }
  return { mentions: found, mentionAll: ALL_RE.test(text) };
}

export function apiRouter(store) {
  const r = Router();
  const auth = requireAuth(store);
  const loginLimit = rateLimiter({ limit: 10 });

  r.get('/health', (req, res) => res.json({ ok: true, db: store.kind }));

  // ---------- Auth & account ----------

  r.post('/auth/login', async (req, res) => {
    const id = String(req.body?.id || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!id || !password) return bad(res, 'Enter your ID and password');
    const key = `${req.ip}|${id}`;
    if (!loginLimit.hit(key)) return bad(res, 'Too many tries. Wait 10 minutes and try again.', 429);
    const user = await store.users.get(id);
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return bad(res, 'Wrong ID or password', 401);
    }
    loginLimit.reset(key);
    res.json({ token: signToken(user), user: publicUser(user) });
  });

  r.get('/auth/me', auth, (req, res) => res.json({ user: publicUser(req.user) }));

  r.post('/auth/password', auth, async (req, res) => {
    const { current, next } = req.body || {};
    if (!(await bcrypt.compare(String(current || ''), req.user.passwordHash))) {
      return bad(res, 'Current password is wrong');
    }
    const err = passwordError(next);
    if (err) return bad(res, err);
    if (next === current) return bad(res, 'New password must be different');
    const patch = {
      passwordHash: await bcrypt.hash(next, 10),
      mustChangePassword: false,
      passwordVersion: (req.user.passwordVersion || 0) + 1,
    };
    await store.users.update(req.user._id, patch);
    const user = { ...req.user, ...patch };
    res.json({ token: signToken(user), user: publicUser(user) });
  });

  r.patch('/auth/profile', auth, async (req, res) => {
    const name = String(req.body?.name || '').trim().replace(/\s+/g, ' ');
    if (!name || name.length > NAME_MAX) return bad(res, `Name must be 1–${NAME_MAX} characters`);
    if (name.includes('@')) return bad(res, 'Name cannot contain @');
    const taken = (await store.users.list()).some((u) => u._id !== req.user._id && u.name.toLowerCase() === name.toLowerCase());
    if (taken) return bad(res, 'A teammate already uses that name');
    await store.users.update(req.user._id, { name });
    res.json({ user: publicUser({ ...req.user, name }) });
  });

  // The daily summary pop-up was shown: don't show it again on this date (any device).
  r.post('/auth/brief-seen', auth, async (req, res) => {
    const date = String(req.body?.date || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return bad(res, 'Bad date');
    await store.users.update(req.user._id, { briefSeen: date });
    res.json({ user: publicUser({ ...req.user, briefSeen: date }) });
  });

  // Team leader sets a temporary password for a teammate (the app shows it to the leader) and logs out their sessions.
  r.post('/auth/reset', auth, async (req, res) => {
    if (!publicUser(req.user).isLeader) return bad(res, 'Only the team leader can reset passwords', 403);
    const id = String(req.body?.id || '').trim().toLowerCase();
    if (id === req.user._id) return bad(res, 'Use "Change password" for your own account');
    const password = req.body?.password === undefined ? DEFAULT_PASSWORD : req.body.password;
    const err = passwordError(password);
    if (err) return bad(res, err);
    const target = await store.users.get(id);
    if (!target) return bad(res, 'No member with that ID', 404);
    await store.users.update(id, {
      passwordHash: await bcrypt.hash(password, 10),
      mustChangePassword: true,
      passwordVersion: (target.passwordVersion || 0) + 1,
    });
    // Read it back: the teammate must be able to log in with this password right away.
    const saved = await store.users.get(id);
    if (!saved || !(await bcrypt.compare(password, saved.passwordHash))) {
      return bad(res, 'The new password was not saved. Please try again.', 500);
    }
    res.json({ ok: true, user: publicUser(saved) });
  });

  // ---------- Team & progress (public read) ----------

  r.get('/team', async (req, res) => {
    const users = await store.users.list();
    res.json({ users: users.map(publicUser).sort((a, b) => a.member.localeCompare(b.member) || a.id.localeCompare(b.id)) });
  });

  r.get('/progress', async (req, res) => {
    res.json({ progress: await store.progress.list() });
  });

  r.put('/progress/step', auth, async (req, res) => {
    const stepId = String(req.body?.stepId || '');
    const done = !!req.body?.done;
    if (finalIds.has(stepId)) {
      await store.progress.setStep(TEAM_ID, 0, stepId, done);
      return res.json({ ok: true });
    }
    const target = await tickTarget(store, stepId, req.user, PLAN_STEP_IDS);
    if (target.error) return bad(res, target.error, target.status || 400);
    await store.progress.setStep(req.user._id, target.week, stepId, done);
    res.json({ ok: true });
  });

  r.put('/progress/status', auth, async (req, res) => {
    const week = Number(req.body?.week);
    if (!validWeek(week)) return bad(res, 'Unknown week');
    const blocked = !!req.body?.blocked;
    const note = blocked ? String(req.body?.note || '').trim().slice(0, 300) : '';
    await store.progress.setStatus(req.user._id, week, { blocked, note });
    res.json({ ok: true });
  });

  // ---------- Weekly chat (members only) ----------

  // Small chat overview for the menu badge, pop-up notifications and My Work.
  r.get('/chat/summary', auth, async (req, res) => {
    const [weeks, mentions, latest] = await Promise.all([
      store.messages.summary(),
      store.messages.mentioning(req.user._id, 30),
      store.messages.list({ limit: 50 }),
    ]);
    res.json({
      weeks,
      latest: latest.map((m) => ({
        id: m._id,
        week: m.week,
        userId: m.userId,
        name: m.name,
        member: m.member,
        tag: m.tag,
        text: (m.text || '').slice(0, 160),
        file: m.attachment?.name || null,
        mentionIds: (m.mentions || []).map((x) => x.id),
        mentionAll: !!m.mentionAll,
        createdAt: m.createdAt,
      })),
      mentions: mentions.map((m) => ({
        id: m._id,
        week: m.week,
        userId: m.userId,
        name: m.name,
        member: m.member,
        text: (m.text || m.attachment?.name || '').slice(0, 160),
        createdAt: m.createdAt,
      })),
    });
  });

  // ?week=3 for one week, no week (or week=all) for every week. ?before=<ISO time> loads older messages.
  r.get('/chat', auth, async (req, res) => {
    const all = !req.query.week || req.query.week === 'all';
    const week = all ? null : Number(req.query.week);
    if (!all && !validWeek(week)) return bad(res, 'Unknown week');
    const before = req.query.before && !Number.isNaN(Date.parse(req.query.before)) ? req.query.before : null;
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 150));
    const pinned = req.query.pinned === '1';
    res.json({ messages: await store.messages.list({ week, limit, before, pinned }) });
  });

  r.post('/chat', auth, async (req, res) => {
    const week = Number(req.body?.week);
    const text = String(req.body?.text || '').trim();
    const tag = TAGS.has(req.body?.tag) ? req.body.tag : 'general';
    if (!validWeek(week)) return bad(res, 'Unknown week');
    if (text.length > MESSAGE_MAX) return bad(res, `Keep messages under ${MESSAGE_MAX} characters`);

    let attachment = null;
    if (req.body?.attachment) {
      const file = await store.files.get(String(req.body.attachment));
      if (!file || file.userId !== req.user._id) return bad(res, 'Attachment not found');
      if (!file.complete) return bad(res, 'The file has not finished uploading');
      if (file.messageId) return bad(res, 'That file is already attached to a message');
      attachment = { id: file._id, name: file.name, type: file.type, size: file.size };
    }
    if (!text && !attachment) return bad(res, 'Message is empty');

    let replyTo = null;
    if (req.body?.replyTo) {
      const parent = await store.messages.get(String(req.body.replyTo));
      if (parent) replyTo = { id: parent._id, name: parent.name, text: (parent.text || parent.attachment?.name || '').slice(0, 140) };
    }
    const { mentions, mentionAll } = findMentions(text, await store.users.list(), req.user._id);
    const msg = {
      _id: crypto.randomUUID(),
      week,
      userId: req.user._id,
      name: req.user.name,
      member: req.user.member,
      text,
      tag,
      replyTo,
      mentions,
      mentionAll,
      attachment,
      likes: [],
      resolved: false,
      pinned: false,
      bytes: messageBytes(text, attachment),
      createdAt: new Date(),
    };
    await store.messages.add(msg);
    if (attachment) await store.files.update(attachment.id, { messageId: msg._id });
    await enforceLimit(store);
    await pushToUsers(store, (userId) => {
      if (userId === req.user._id) return null;
      const mentioned = msg.mentionAll || mentions.some((x) => x.id === userId);
      const preview = text ? text.slice(0, 140) : `📎 ${attachment?.name || 'File'}`;
      return {
        title: mentioned ? `${req.user.name} mentioned you · W${week}` : `${req.user.name} · W${week}${tag !== 'general' ? ` · ${TAG_LABEL[tag]}` : ''}`,
        body: preview,
        url: '/chat',
        tag: `chat-${msg._id}`,
      };
    });
    res.status(201).json({ message: msg });
  });

  r.post('/chat/:id/like', auth, async (req, res) => {
    const msg = await store.messages.get(req.params.id);
    if (!msg) return bad(res, 'Message not found', 404);
    const likes = new Set(msg.likes || []);
    if (likes.has(req.user._id)) likes.delete(req.user._id);
    else likes.add(req.user._id);
    await store.messages.update(msg._id, { likes: [...likes] });
    res.json({ likes: [...likes] });
  });

  r.post('/chat/:id/resolve', auth, async (req, res) => {
    const msg = await store.messages.get(req.params.id);
    if (!msg) return bad(res, 'Message not found', 404);
    const resolved = !msg.resolved;
    await store.messages.update(msg._id, { resolved, resolvedBy: resolved ? req.user.name : null });
    res.json({ resolved });
  });

  // Anyone can pin. Unpinning: whoever pinned it, the author, or the team leader.
  r.post('/chat/:id/pin', auth, async (req, res) => {
    const msg = await store.messages.get(req.params.id);
    if (!msg) return bad(res, 'Message not found', 404);
    if (msg.pinned) {
      const allowed = msg.pinnedBy?.id === req.user._id || msg.userId === req.user._id || publicUser(req.user).isLeader;
      if (!allowed) return bad(res, `Only ${msg.pinnedBy?.name || 'the person who pinned it'} or the team leader can unpin this`, 403);
      await store.messages.update(msg._id, { pinned: false, pinnedBy: null, pinnedAt: null });
      return res.json({ pinned: false, pinnedBy: null });
    }
    const pinnedBy = { id: req.user._id, name: req.user.name };
    await store.messages.update(msg._id, { pinned: true, pinnedBy, pinnedAt: new Date() });
    res.json({ pinned: true, pinnedBy });
  });

  // Authors delete their own messages. Pinned messages: only the team leader, and only with ?confirm=pinned.
  r.delete('/chat/:id', auth, async (req, res) => {
    const msg = await store.messages.get(req.params.id);
    if (!msg) return bad(res, 'Message not found', 404);
    const leader = publicUser(req.user).isLeader;
    if (msg.pinned) {
      if (!leader) return bad(res, 'Pinned messages can only be deleted by the team leader', 403);
      if (req.query.confirm !== 'pinned') return bad(res, 'This message is pinned. Confirm to delete it.', 409);
    } else if (msg.userId !== req.user._id && !leader) {
      return bad(res, 'You can only delete your own messages', 403);
    }
    await removeMessages(store, [msg]);
    res.json({ ok: true });
  });

  r.get('/chat/storage', auth, async (req, res) => {
    res.json(await storageStatus(store));
  });

  // The team leader answers the "storage is full" question: also remove the oldest pinned messages.
  r.post('/chat/cleanup', auth, async (req, res) => {
    if (!publicUser(req.user).isLeader) return bad(res, 'Only the team leader can do this', 403);
    const result = await enforceLimit(store, { includePinned: !!req.body?.includePinned });
    res.json({ ...result, status: await storageStatus(store) });
  });

  // ---------- Chat attachments (max 15 MB, uploaded in 3 MB pieces) ----------

  r.post('/files', auth, async (req, res) => {
    const size = Number(req.body?.size);
    const name = String(req.body?.name || 'file').split(/[\\/]/).pop().slice(0, 120) || 'file';
    const type = String(req.body?.type || 'application/octet-stream').slice(0, 100);
    if (!Number.isInteger(size) || size <= 0) return bad(res, 'The file is empty');
    if (size > MAX_FILE_BYTES) return bad(res, 'Files can be at most 15 MB', 413);
    await removeUnattachedFiles(store);
    const { total } = await store.messages.usage();
    if (total + size > HARD_LIMIT_BYTES) {
      return bad(res, 'Chat storage is full. Ask the team leader to remove old pinned messages first.', 507);
    }
    const file = {
      _id: crypto.randomUUID(),
      userId: req.user._id,
      name,
      type,
      size,
      chunkSize: CHUNK_BYTES,
      chunkCount: Math.ceil(size / CHUNK_BYTES),
      complete: false,
      messageId: null,
      createdAt: new Date(),
    };
    await store.files.create(file);
    res.status(201).json({ id: file._id, chunkSize: file.chunkSize, chunkCount: file.chunkCount });
  });

  r.put('/files/:id/chunks/:n', auth, express.raw({ type: () => true, limit: '4mb' }), async (req, res) => {
    const file = await store.files.get(req.params.id);
    const n = Number(req.params.n);
    if (!file || file.userId !== req.user._id) return bad(res, 'Upload not found', 404);
    if (file.complete) return bad(res, 'Upload already finished');
    if (!Number.isInteger(n) || n < 0 || n >= file.chunkCount) return bad(res, 'Bad piece number');
    const buf = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    const expected = n === file.chunkCount - 1 ? file.size - n * file.chunkSize : file.chunkSize;
    if (buf.length !== expected) return bad(res, 'Piece has the wrong size. Try the upload again.');
    await store.files.putChunk(file._id, n, buf);
    res.json({ ok: true });
  });

  r.post('/files/:id/complete', auth, async (req, res) => {
    const file = await store.files.get(req.params.id);
    if (!file || file.userId !== req.user._id) return bad(res, 'Upload not found', 404);
    const pieces = await store.files.chunkSizes(file._id);
    const received = new Set(pieces.map((p) => p.n));
    const bytes = pieces.reduce((s, p) => s + p.size, 0);
    if (received.size !== file.chunkCount || bytes !== file.size) return bad(res, 'Some parts are missing. Try the upload again.');
    await store.files.update(file._id, { complete: true });
    res.json({ file: { id: file._id, name: file.name, type: file.type, size: file.size } });
  });

  r.get('/files/:id', auth, async (req, res) => {
    const file = await store.files.get(req.params.id);
    if (!file || !file.complete) return bad(res, 'File not found', 404);
    res.json({ id: file._id, name: file.name, type: file.type, size: file.size, chunkCount: file.chunkCount });
  });

  r.get('/files/:id/chunks/:n', auth, async (req, res) => {
    const buf = await store.files.getChunk(req.params.id, Number(req.params.n));
    if (!buf) return bad(res, 'File not found', 404);
    res.set({ 'Content-Type': 'application/octet-stream', 'Cache-Control': 'private, max-age=86400' });
    res.end(buf);
  });

  // ---------- Push notifications ----------

  r.get('/push/key', (req, res) => res.json({ enabled: PUSH_ENABLED, publicKey: PUSH_ENABLED ? PUSH_PUBLIC_KEY : null }));

  r.post('/push/subscribe', auth, async (req, res) => {
    if (!PUSH_ENABLED) return bad(res, 'Push notifications are not set up on the server', 503);
    const sub = req.body?.subscription;
    const endpoint = String(sub?.endpoint || '');
    if (!endpoint.startsWith('https://') || !sub?.keys?.p256dh || !sub?.keys?.auth) return bad(res, 'Invalid subscription');
    const subscription = { endpoint, expirationTime: sub.expirationTime ?? null, keys: { p256dh: String(sub.keys.p256dh), auth: String(sub.keys.auth) } };
    await store.push.save({ _id: subscriptionId(endpoint), userId: req.user._id, subscription, createdAt: new Date() });
    res.json({ ok: true });
  });

  // No login needed: only the device itself knows its endpoint, and logout calls this after the token is gone.
  r.post('/push/unsubscribe', async (req, res) => {
    const endpoint = String(req.body?.endpoint || '');
    if (endpoint) await store.push.remove(subscriptionId(endpoint));
    res.json({ ok: true });
  });

  researchRoutes(r, store, auth);

  r.use((req, res) => bad(res, 'Not found', 404));
  return r;
}
