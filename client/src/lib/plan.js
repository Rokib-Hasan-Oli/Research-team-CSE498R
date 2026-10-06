// The team plan as the app uses it: built-in weeks (shared/plan.js) + what the team added in the app
// (team tasks, members' own tasks, week titles set by the leader).
import { CYCLE_WEEKS, PAPERS_PER_MEMBER, planWeek } from '../../../shared/plan.js';
import { currentWeek, WEEKS } from '../../../shared/weeks.js';

export { CYCLE_WEEKS, PAPERS_PER_MEMBER };

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const teamTasks = (week, team) => (team?.tasks || []).filter((t) => t.scope === 'team' && t.week === week);
export const ownTasks = (userId, week, team) => (team?.tasks || []).filter((t) => t.scope === 'own' && t.week === week && t.userId === userId);

/** Title, goal (HTML) and guidance for a week. Weeks without a built-in plan show what the leader set. */
export function weekInfo(week, team) {
  const base = planWeek(week) || { week };
  const custom = (team?.weekMeta || []).find((w) => w.week === week);
  const builtIn = base.planned !== false;
  const hasTeamTasks = teamTasks(week, team).length > 0;
  return {
    week,
    builtIn,
    planned: builtIn || !!custom?.title || hasTeamTasks,
    title: custom?.title || base.title || 'To be planned',
    goal: custom?.goal ? escapeHtml(custom.goal) : base.goal || '',
    timePlan: base.timePlan || [],
    show: base.show || [],
    faculty: base.faculty || [],
    tips: base.tips || [],
    warnings: base.warnings || [],
    steps: base.steps || [],
    endAt: WEEKS[week - 1]?.end,
  };
}

/**
 * Everything one member can tick in a week:
 *   kind 'plan' (built-in suggestion, HTML), 'team' (added by the leader), 'own' (added by this member).
 */
export function tasksFor(user, week, team) {
  const info = planWeek(week);
  return [
    ...(info?.steps || []).map((s) => ({ id: s.id, html: s.html, kind: 'plan', week })),
    ...teamTasks(week, team).map((t) => ({ id: t._id, text: t.text, kind: 'team', week, task: t })),
    ...ownTasks(user.id, week, team).map((t) => ({ id: t._id, text: t.text, kind: 'own', week, task: t })),
  ];
}

/** Plain text of a task, for chat messages and short previews. */
export function taskText(item) {
  if (item.text) return item.text;
  const el = document.createElement('div');
  el.innerHTML = item.html || '';
  return (el.textContent || '').replace(/\s+/g, ' ').trim();
}

/** The week the Research board opens on: the running week, or the next one during the break. */
export function boardWeek(now = Date.now()) {
  const cw = currentWeek(now);
  return cw.status === 'break' || cw.status === 'not-started' ? cw.next.week : cw.week;
}

export const memberTag = (key) => (key || '').toUpperCase();
export const memberLabel = (key) => `Member ${String(key || '').replace(/\D/g, '')}`;
