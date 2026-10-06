import { WEEKS, weekElapsed, weekStatus } from '../../../shared/weeks.js';
import { tasksFor } from './plan.js';

export function indexProgress(rows) {
  const map = new Map();
  for (const r of rows || []) map.set(`${r.userId}:${r.week}`, r);
  return map;
}

/** Ticks of one member in one week. `team` is the TeamContext value (index + tasks). */
export function weekStats(user, week, team) {
  const items = tasksFor(user, week, team);
  const row = team.index.get(`${user.id}:${week}`);
  const steps = row?.steps || {};
  const doneItems = items.filter((i) => steps[i.id]);
  const times = doneItems.map((i) => new Date(steps[i.id]).getTime());
  return {
    items,
    total: items.length,
    done: doneItems.length,
    pct: items.length ? Math.round((doneItems.length / items.length) * 100) : 0,
    doneMap: steps,
    blocked: !!row?.blocked,
    note: row?.note || '',
    lastAt: times.length ? Math.max(...times) : null,
  };
}

/** Unfinished tasks from weeks that closed before `week`. They are shown on top of `week`. */
export function carriedSteps(user, week, team, now = Date.now()) {
  const out = [];
  for (const w of WEEKS) {
    if (w.week >= week || weekStatus(w.week, now) !== 'closed') continue;
    const s = weekStats(user, w.week, team);
    s.items.forEach((item, i) => {
      if (!s.doneMap[item.id]) out.push({ ...item, num: i + 1 });
    });
  }
  return out;
}

export function overallStats(user, team) {
  let done = 0;
  let total = 0;
  for (const w of WEEKS) {
    const s = weekStats(user, w.week, team);
    done += s.done;
    total += s.total;
  }
  return { done, total, pct: total ? Math.round((done / total) * 100) : 0 };
}

/** Plain-language status for one member in one week. */
export function statusOf(stats, week, now = Date.now()) {
  const ws = weekStatus(week, now);
  if (stats.total && stats.done === stats.total) return { key: 'done', label: 'Done' };
  if (ws === 'upcoming') return { key: 'upcoming', label: 'Upcoming' };
  if (ws === 'closed') return { key: 'late', label: stats.total ? 'Unfinished' : 'No tasks' };
  if (stats.blocked) return { key: 'blocked', label: 'Blocked' };
  if (!stats.total) return { key: 'upcoming', label: 'No tasks yet' };
  const pace = weekElapsed(week, now) * 100;
  if (stats.pct + 15 >= pace) return { key: 'ok', label: 'On track' };
  return { key: 'behind', label: 'Behind' };
}

export function recentActivity(users, team, limit = 12) {
  const byId = Object.fromEntries(users.map((u) => [u.id, u]));
  const out = [];
  for (const r of team.rows || []) {
    const u = byId[r.userId];
    if (!u || !r.week) continue;
    const items = tasksFor(u, r.week, team);
    for (const [stepId, at] of Object.entries(r.steps || {})) {
      const idx = items.findIndex((i) => i.id === stepId);
      if (idx < 0) continue;
      out.push({ user: u, week: r.week, step: idx + 1, item: items[idx], at: new Date(at).getTime() });
    }
  }
  return out.sort((a, b) => b.at - a.at).slice(0, limit);
}
