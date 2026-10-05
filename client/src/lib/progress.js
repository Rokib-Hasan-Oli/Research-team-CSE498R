import { WEEKS, weekElapsed, weekStatus } from '../../../shared/weeks.js';
import { getWeek, totalSteps } from './workbook.js';

export function indexProgress(rows) {
  const map = new Map();
  for (const r of rows || []) map.set(`${r.userId}:${r.week}`, r);
  return map;
}

export function weekStats(user, week, index) {
  const w = getWeek(user.member, week);
  const row = index.get(`${user.id}:${week}`);
  const steps = row?.steps || {};
  const ids = w ? w.steps.map((s) => s.id) : [];
  const doneIds = ids.filter((id) => steps[id]);
  const times = doneIds.map((id) => new Date(steps[id]).getTime());
  return {
    total: ids.length,
    done: doneIds.length,
    pct: ids.length ? Math.round((doneIds.length / ids.length) * 100) : 0,
    doneMap: steps,
    blocked: !!row?.blocked,
    note: row?.note || '',
    lastAt: times.length ? Math.max(...times) : null,
  };
}

/**
 * Unfinished steps from weeks that already closed before `week`.
 * These are shown at the top of the member's list for `week`.
 */
export function carriedSteps(user, week, index, now = Date.now()) {
  const out = [];
  for (const w of WEEKS) {
    if (w.week >= week || weekStatus(w.week, now) !== 'closed') continue;
    const data = getWeek(user.member, w.week);
    const done = index.get(`${user.id}:${w.week}`)?.steps || {};
    data?.steps.forEach((s, i) => {
      if (!done[s.id]) out.push({ ...s, week: w.week, num: i + 1 });
    });
  }
  return out;
}

export function overallStats(user, index) {
  let done = 0;
  for (const w of WEEKS) done += weekStats(user, w.week, index).done;
  const total = totalSteps(user.member);
  return { done, total, pct: total ? Math.round((done / total) * 100) : 0 };
}

/** Plain-language status for one member in one week. */
export function statusOf(stats, week, now = Date.now()) {
  const ws = weekStatus(week, now);
  if (stats.total && stats.done === stats.total) return { key: 'done', label: 'Done' };
  if (ws === 'upcoming') return { key: 'upcoming', label: 'Upcoming' };
  if (ws === 'closed') return { key: 'late', label: 'Unfinished' };
  if (stats.blocked) return { key: 'blocked', label: 'Blocked' };
  const pace = weekElapsed(week, now) * 100;
  if (stats.pct + 15 >= pace) return { key: 'ok', label: 'On track' };
  return { key: 'behind', label: 'Behind' };
}

export function recentActivity(users, rows, limit = 12) {
  const byId = Object.fromEntries(users.map((u) => [u.id, u]));
  const out = [];
  for (const r of rows || []) {
    const u = byId[r.userId];
    if (!u) continue;
    const w = getWeek(u.member, r.week);
    if (!w) continue;
    for (const [stepId, at] of Object.entries(r.steps || {})) {
      const idx = w.steps.findIndex((s) => s.id === stepId);
      if (idx < 0) continue;
      out.push({ user: u, week: r.week, step: idx + 1, html: w.steps[idx].html, at: new Date(at).getTime() });
    }
  }
  return out.sort((a, b) => b.at - a.at).slice(0, limit);
}
