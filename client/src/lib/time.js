import { TIMEZONE } from '../../../shared/weeks.js';

const make = (opts) => new Intl.DateTimeFormat('en-GB', { timeZone: TIMEZONE, ...opts });

const deadlineFmt = make({ weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
const dateFmt = make({ day: 'numeric', month: 'short' });
const timeFmt = make({ hour: 'numeric', minute: '2-digit', hour12: true });
const dayFmt = make({ weekday: 'short', day: 'numeric', month: 'short' });
const weekdayFmt = make({ weekday: 'short' });
const hourFmt = make({ hour: 'numeric', hourCycle: 'h23' });

export const fmtDeadline = (t) => deadlineFmt.format(t).replace(/\b(am|pm)\b/i, (s) => s.toUpperCase());
export const fmtDate = (t) => dateFmt.format(t);
export const fmtTime = (t) => timeFmt.format(new Date(t)).replace(/\b(am|pm)\b/i, (s) => s.toUpperCase());
export const fmtDay = (t) => dayFmt.format(new Date(t));

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** 0 = Sunday … 6 = Saturday, in Bangladesh time. */
export const dhakaWeekday = (t = Date.now()) => WEEKDAYS.indexOf(weekdayFmt.format(t));
export const dhakaHour = (t = Date.now()) => Number(hourFmt.format(t));

export function ago(t, now = Date.now()) {
  if (!t) return 'never';
  const s = Math.max(0, Math.round((now - new Date(t).getTime()) / 1000));
  if (s < 60) return 'just now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.floor(h / 24);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}

export function leftLabel(t) {
  if (t.closed) return 'Closed';
  if (t.days > 0) return `${t.days} d ${t.hours} h left`;
  if (t.hours > 0) return `${t.hours} h ${t.minutes} min left`;
  return `${t.minutes} min left`;
}
