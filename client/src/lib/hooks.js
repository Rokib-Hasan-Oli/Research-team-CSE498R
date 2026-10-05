import { useEffect, useRef, useState } from 'react';

// Development only: open any page with ?now=2026-10-12T15:00:00+06:00 to preview the schedule
// at another time (break screen, carried-over steps …). Add ?now=off to go back. Ignored in production builds.
const TIME_OFFSET = (() => {
  if (!import.meta.env.DEV) return 0;
  try {
    const param = new URLSearchParams(window.location.search).get('now');
    if (param === 'off') sessionStorage.removeItem('devNow');
    else if (param) sessionStorage.setItem('devNow', param);
    const value = sessionStorage.getItem('devNow');
    const t = value ? Date.parse(value) : NaN;
    return Number.isNaN(t) ? 0 : t - Date.now();
  } catch {
    return 0;
  }
})();

const clock = () => Date.now() + TIME_OFFSET;

/** Current time, refreshed every `ms` milliseconds. */
export function useNow(ms = 30000) {
  const [now, setNow] = useState(clock);
  useEffect(() => {
    const id = setInterval(() => setNow(clock()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

/** Run `fn` now, then every `ms` while the tab is visible (and again when it becomes visible). */
export function usePolling(fn, ms, deps = []) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    let stopped = false;
    const tick = () => {
      if (!stopped && document.visibilityState === 'visible') ref.current();
    };
    ref.current();
    const id = setInterval(tick, ms);
    document.addEventListener('visibilitychange', tick);
    return () => {
      stopped = true;
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ms, ...deps]);
}

export function useLocalState(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw == null ? initial : JSON.parse(raw);
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {}
  }, [key, value]);
  return [value, setValue];
}
