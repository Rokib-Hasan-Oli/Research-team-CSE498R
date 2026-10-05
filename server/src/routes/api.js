import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { Router } from 'express';
import { WEEK_COUNT } from '../../../shared/weeks.js';
import { publicUser, rateLimiter, requireAuth, signToken } from '../auth.js';
import { passwordError } from '../config.js';
import { DEFAULT_PASSWORD } from '../members.js';
import { finalIds, stepIndex, TEAM_ID } from '../workbook.js';

const TAGS = new Set(['general', 'help', 'update', 'standup', 'resource']);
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

  // Team leader resets a teammate's password back to the default.
  r.post('/auth/reset', auth, async (req, res) => {
    if (!publicUser(req.user).isLeader) return bad(res, 'Only the team leader can reset passwords', 403);
    const id = String(req.body?.id || '').trim().toLowerCase();
    const target = await store.users.get(id);
    if (!target) return bad(res, 'No member with that ID', 404);
    await store.users.update(id, {
      passwordHash: await bcrypt.hash(DEFAULT_PASSWORD, 10),
      mustChangePassword: true,
      passwordVersion: (target.passwordVersion || 0) + 1,
    });
    res.json({ ok: true });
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
    const step = stepIndex.get(stepId);
    if (!step) return bad(res, 'Unknown step');
    if (step.member !== req.user.member) return bad(res, 'You can only tick your own tasks', 403);
    await store.progress.setStep(req.user._id, step.week, stepId, done);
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

  r.get('/chat/summary', auth, async (req, res) => {
    const [weeks, mentions] = await Promise.all([
      store.messages.summary(),
      store.messages.mentioning(req.user._id, 30),
    ]);
    res.json({
      weeks,
      mentions: mentions.map((m) => ({
        id: m._id,
        week: m.week,
        userId: m.userId,
        name: m.name,
        member: m.member,
        text: m.text.slice(0, 160),
        createdAt: m.createdAt,
      })),
    });
  });

  r.get('/chat', auth, async (req, res) => {
    const week = Number(req.query.week);
    if (!validWeek(week)) return bad(res, 'Unknown week');
    res.json({ messages: await store.messages.list(week, 300) });
  });

  r.post('/chat', auth, async (req, res) => {
    const week = Number(req.body?.week);
    const text = String(req.body?.text || '').trim();
    const tag = TAGS.has(req.body?.tag) ? req.body.tag : 'general';
    if (!validWeek(week)) return bad(res, 'Unknown week');
    if (!text) return bad(res, 'Message is empty');
    if (text.length > MESSAGE_MAX) return bad(res, `Keep messages under ${MESSAGE_MAX} characters`);
    let replyTo = null;
    if (req.body?.replyTo) {
      const parent = await store.messages.get(String(req.body.replyTo));
      if (parent) replyTo = { id: parent._id, name: parent.name, text: parent.text.slice(0, 140) };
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
      likes: [],
      resolved: false,
      createdAt: new Date(),
    };
    await store.messages.add(msg);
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

  r.delete('/chat/:id', auth, async (req, res) => {
    const msg = await store.messages.get(req.params.id);
    if (!msg) return bad(res, 'Message not found', 404);
    if (msg.userId !== req.user._id) return bad(res, 'You can only delete your own messages', 403);
    await store.messages.remove(msg._id);
    res.json({ ok: true });
  });

  r.use((req, res) => bad(res, 'Not found', 404));
  return r;
}
