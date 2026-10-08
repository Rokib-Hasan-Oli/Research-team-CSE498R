import jwt from 'jsonwebtoken';
import { JWT_SECRET, LEADER_ID } from './config.js';

export function signToken(user) {
  return jwt.sign({ sub: user._id, pv: user.passwordVersion || 0 }, JWT_SECRET, { expiresIn: '30d' });
}

export function publicUser(u) {
  return {
    id: u._id,
    name: u.name,
    member: u.member,
    mustChangePassword: !!u.mustChangePassword,
    isLeader: !!LEADER_ID && u._id === LEADER_ID,
    lastSeenAt: u.lastSeenAt || null,
    briefSeen: u.briefSeen || null, // Bangladesh date (YYYY-MM-DD) the daily summary pop-up was last shown
  };
}

const SEEN_EVERY_MS = 60 * 1000;

export function requireAuth(store) {
  return async (req, res, next) => {
    const header = req.get('authorization') || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ error: 'Please log in' });
    let payload;
    try {
      payload = jwt.verify(token, JWT_SECRET);
    } catch {
      return res.status(401).json({ error: 'Your session expired. Please log in again.' });
    }
    const user = await store.users.get(payload.sub);
    // A password change bumps passwordVersion, which logs out old sessions.
    if (!user || (user.passwordVersion || 0) !== (payload.pv || 0)) {
      return res.status(401).json({ error: 'Please log in again' });
    }
    const last = user.lastSeenAt ? new Date(user.lastSeenAt).getTime() : 0;
    if (Date.now() - last > SEEN_EVERY_MS) {
      user.lastSeenAt = new Date();
      store.users.update(user._id, { lastSeenAt: user.lastSeenAt }).catch(() => {});
    }
    req.user = user;
    next();
  };
}

/** Small in-memory limiter for login attempts: max `limit` per key per window. */
export function rateLimiter({ limit = 10, windowMs = 10 * 60 * 1000 } = {}) {
  const hits = new Map();
  return {
    hit(key) {
      const now = Date.now();
      const h = hits.get(key);
      if (!h || now - h.start > windowMs) {
        hits.set(key, { start: now, count: 1 });
        return true;
      }
      h.count += 1;
      return h.count <= limit;
    },
    reset(key) {
      hits.delete(key);
    },
  };
}
