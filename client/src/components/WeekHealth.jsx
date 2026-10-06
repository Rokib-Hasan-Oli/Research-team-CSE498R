import { BatteryCharging, Flag, Heart } from 'lucide-react';
import { currentWeek, timeLeft, timeUntil, weekElapsed } from '../../../shared/weeks.js';
import { useNow } from '../lib/hooks.js';

const pad = (n) => String(n).padStart(2, '0');

/** Where the week is, as a game-style health bar: full at the start, empty at the deadline. */
function useWeekHealth() {
  const now = useNow(1000);
  const cw = currentWeek(now);
  if (cw.status === 'finished') {
    return { mode: 'done', pct: 0, tier: 'done', label: 'All weeks done', t: null };
  }
  if (cw.status === 'break' || cw.status === 'not-started') {
    // Between weeks the bar "recharges" until the next week opens.
    const from = cw.status === 'break' ? cw.end : cw.next.start - 24 * 3600000;
    const pct = Math.min(100, Math.max(0, ((now - from) / (cw.next.start - from)) * 100));
    return { mode: 'charge', pct, tier: 'charge', label: `Recharging · W${cw.next.week} starts in`, t: timeUntil(cw.next.start, now) };
  }
  const pct = Math.max(0, 100 - weekElapsed(cw.week, now) * 100);
  const tier = pct > 50 ? 'high' : pct > 20 ? 'mid' : 'low';
  return { mode: 'open', pct, tier, label: `W${cw.week} time left`, t: timeLeft(cw.week, now) };
}

/** Sidebar card: label, segmented bar and a live d / h / m / s countdown. */
export default function WeekHealth() {
  const h = useWeekHealth();
  const Icon = h.mode === 'charge' ? BatteryCharging : h.mode === 'done' ? Flag : Heart;
  return (
    <div className={`hp hp-${h.tier}`} role="timer" aria-label={h.t ? `${h.label} ${h.t.days} days ${h.t.hours} hours` : h.label}>
      <div className="hp-top">
        <Icon size={15} className="hp-icon" />
        <span>{h.label}</span>
        <b>{Math.round(h.pct)}%</b>
      </div>
      <div className="hp-bar">
        <i style={{ width: `${h.pct}%` }} />
      </div>
      {h.t && (
        <div className="hp-time">
          <span>
            <b>{h.t.days}</b>d
          </span>
          <span>
            <b>{pad(h.t.hours)}</b>h
          </span>
          <span>
            <b>{pad(h.t.minutes)}</b>m
          </span>
          <span>
            <b>{pad(h.t.seconds)}</b>s
          </span>
        </div>
      )}
    </div>
  );
}

/** Thin version for the phone top bar. */
export function WeekHealthStrip() {
  const h = useWeekHealth();
  return (
    <div className={`hp-strip hp-${h.tier}`} title={h.t ? `${h.label}: ${h.t.days}d ${h.t.hours}h ${h.t.minutes}m` : h.label}>
      <i style={{ width: `${h.pct}%` }} />
    </div>
  );
}
