import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { api } from '../lib/api.js';
import { usePolling } from '../lib/hooks.js';
import { indexProgress } from '../lib/progress.js';

const TeamContext = createContext(null);

/** Team accounts, everyone's ticks, tasks, week titles and the Research board, refreshed every 20 s. */
export function TeamProvider({ children }) {
  const [users, setUsers] = useState([]);
  const [rows, setRows] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [weekMeta, setWeekMeta] = useState([]);
  const [board, setBoard] = useState({ datasets: [], papers: [], perMember: 2 });
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    try {
      const [t, p, plan, b] = await Promise.all([api('/team'), api('/progress'), api('/plan'), api('/board')]);
      setUsers(t.users);
      setRows(p.progress);
      setTasks(plan.tasks);
      setWeekMeta(plan.weeks);
      setBoard(b);
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoaded(true);
    }
  }, []);

  usePolling(reload, 20000);

  // Update the local copy right away so ticks feel instant; the server call runs alongside.
  const applyStep = useCallback((userId, week, stepId, done) => {
    setRows((prev) => {
      const next = prev.map((r) => ({ ...r }));
      let row = next.find((r) => r.userId === userId && r.week === week);
      if (!row) {
        row = { userId, week, steps: {} };
        next.push(row);
      }
      row.steps = { ...(row.steps || {}) };
      if (done) row.steps[stepId] = new Date().toISOString();
      else delete row.steps[stepId];
      return next;
    });
  }, []);

  const applyStatus = useCallback((userId, week, blocked, note) => {
    setRows((prev) => {
      const next = prev.map((r) => ({ ...r }));
      let row = next.find((r) => r.userId === userId && r.week === week);
      if (!row) {
        row = { userId, week, steps: {} };
        next.push(row);
      }
      row.blocked = blocked;
      row.note = note;
      return next;
    });
  }, []);

  const renameUser = useCallback((id, name) => {
    setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, name } : u)));
  }, []);

  const value = useMemo(
    () => ({
      users,
      rows,
      index: indexProgress(rows),
      tasks,
      weekMeta,
      board,
      loaded,
      error,
      reload,
      applyStep,
      applyStatus,
      renameUser,
    }),
    [users, rows, tasks, weekMeta, board, loaded, error, reload, applyStep, applyStatus, renameUser],
  );
  return <TeamContext.Provider value={value}>{children}</TeamContext.Provider>;
}

export const useTeam = () => useContext(TeamContext);
