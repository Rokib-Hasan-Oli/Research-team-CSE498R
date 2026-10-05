// Week schedule, shared by the client and the server. All times are Bangladesh time (Asia/Dhaka, UTC+6).
//
// Each week closes at 12:00 PM on its deadline date. The next 24 hours are a break for the
// weekly report and the faculty meeting, and the next week opens the following day at 12:00 PM.
// Example: Week 1 closes 12 Oct 12:00 PM, Week 2 opens 13 Oct 12:00 PM and closes 19 Oct 12:00 PM.
//
// To move the schedule, edit FIRST_WEEK_START and DEADLINE_DATES.

export const TIMEZONE = 'Asia/Dhaka';

export const FIRST_WEEK_START = '2026-10-05';

export const DEADLINE_DATES = [
  '2026-10-12',
  '2026-10-19',
  '2026-10-26',
  '2026-11-02',
  '2026-11-09',
  '2026-11-16',
  '2026-11-23',
];

const at = (date) => Date.parse(`${date}T12:00:00+06:00`);
const DAY_MS = 24 * 60 * 60 * 1000;

export const WEEKS = DEADLINE_DATES.map((date, i) => ({
  week: i + 1,
  start: i === 0 ? at(FIRST_WEEK_START) : at(DEADLINE_DATES[i - 1]) + DAY_MS,
  end: at(date),
}));

export const WEEK_COUNT = WEEKS.length;

/**
 * Where the team is right now.
 *  status 'open'        → `week` is running.
 *  status 'break'       → `week` just closed; `next` opens at next.start.
 *  status 'not-started' → before Week 1 opens.
 *  status 'finished'    → the last week has closed.
 */
export function currentWeek(now = Date.now()) {
  const t = Number(now);
  const i = WEEKS.findIndex((w) => t < w.end);
  if (i === -1) return { ...WEEKS[WEEK_COUNT - 1], status: 'finished', next: null };
  const w = WEEKS[i];
  if (t >= w.start) return { ...w, status: 'open', next: WEEKS[i + 1] || null };
  if (i === 0) return { ...w, status: 'not-started', next: w };
  return { ...WEEKS[i - 1], status: 'break', next: w };
}

export function weekStatus(week, now = Date.now()) {
  const w = WEEKS[week - 1];
  if (!w) return 'unknown';
  if (now >= w.end) return 'closed';
  if (now < w.start) return 'upcoming';
  return 'open';
}

/** 0..1 share of the week that has already passed. */
export function weekElapsed(week, now = Date.now()) {
  const w = WEEKS[week - 1];
  if (!w) return 0;
  return Math.min(1, Math.max(0, (now - w.start) / (w.end - w.start)));
}

/** Split a time span into days / hours / minutes / seconds until `target`. */
export function timeUntil(target, now = Date.now()) {
  const ms = Math.max(0, target - now);
  return {
    ms,
    days: Math.floor(ms / DAY_MS),
    hours: Math.floor((ms % DAY_MS) / 3600000),
    minutes: Math.floor((ms % 3600000) / 60000),
    seconds: Math.floor((ms % 60000) / 1000),
    closed: ms === 0,
  };
}

export function timeLeft(week, now = Date.now()) {
  return timeUntil(WEEKS[week - 1].end, now);
}
