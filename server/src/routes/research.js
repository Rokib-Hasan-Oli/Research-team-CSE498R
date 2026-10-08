// Weekly tasks (team tasks + everyone's own tasks), week titles, and the Research board
// (dataset vote + each member's papers).
import crypto from 'node:crypto';
import { PAPERS_PER_MEMBER, planWeek } from '../../../shared/plan.js';
import { SUGGESTED_DATASETS, SUGGESTED_PAPERS } from '../../../shared/research.js';
import { WEEK_COUNT } from '../../../shared/weeks.js';
import { publicUser } from '../auth.js';

const TASK_MAX = 300;
const bad = (res, error, status = 400) => res.status(status).json({ error });
const validWeek = (w) => Number.isInteger(w) && w >= 1 && w <= WEEK_COUNT;
const clean = (v, max) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, max);
const cleanUrl = (v) => {
  const s = String(v ?? '').trim();
  if (!s) return '';
  try {
    const u = new URL(s);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString().slice(0, 500) : '';
  } catch {
    return '';
  }
};
const normTitle = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
const isLeader = (user) => publicUser(user).isLeader;
const who = (user) => ({ id: user._id, name: user.name });

/**
 * Merge datasets that appear more than once with the same name (an early version could seed them
 * several times when Vercel started a few copies of the API at once). Votes and chosen weeks are kept.
 */
async function mergeDuplicateDatasets(store) {
  const datasets = (await store.board.list()).filter((i) => i.kind === 'dataset');
  const groups = new Map();
  for (const d of datasets) {
    const key = normTitle(d.name);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(d);
  }
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const score = (d) => (d.chosenWeeks?.length || 0) * 1000 + Object.values(d.votes || {}).flat().length;
    const [keep, ...extra] = [...list].sort((a, b) => score(b) - score(a) || new Date(a.createdAt) - new Date(b.createdAt));
    const votes = {};
    const chosenWeeks = new Set();
    for (const d of list) {
      for (const [week, ids] of Object.entries(d.votes || {})) votes[week] = [...new Set([...(votes[week] || []), ...ids])];
      for (const w of d.chosenWeeks || []) chosenWeeks.add(w);
    }
    await store.board.update(keep._id, { votes, chosenWeeks: [...chosenWeeks].sort((a, b) => a - b) });
    for (const d of extra) await store.board.remove(d._id);
    console.log(`[board] merged ${extra.length} duplicate(s) of "${keep.name}"`);
  }
}

/** Put the datasets from the research plan on the board once, as starting candidates. */
export async function seedBoard(store) {
  await mergeDuplicateDatasets(store);
  if (await store.meta.get('seed:datasets')) return;
  const existing = new Set((await store.board.list()).filter((i) => i.kind === 'dataset').map((d) => normTitle(d.name)));
  const now = Date.now();
  for (const [i, d] of SUGGESTED_DATASETS.entries()) {
    if (existing.has(normTitle(d.name))) continue;
    try {
      // Fixed ids: if two copies of the API seed at the same moment, the second insert fails instead of duplicating.
      await store.board.add({
        _id: `seed-dataset-${i + 1}`,
        kind: 'dataset',
        name: d.name,
        size: d.size,
        notes: d.notes,
        link: d.link,
        suggested: true,
        addedBy: null,
        votes: {}, // { [week]: [userId, …] }
        chosenWeeks: [],
        createdAt: new Date(now + i),
      });
    } catch (err) {
      if (err?.code !== 11000) throw err; // 11000 = already inserted by another copy
    }
  }
  await store.meta.set('seed:datasets', { at: new Date() });
}

export function researchRoutes(r, store, auth) {
  // ---------- Plan: tasks and week titles (public read, like Progress) ----------

  r.get('/plan', async (req, res) => {
    const [tasks, meta] = await Promise.all([store.tasks.list(), store.meta.list()]);
    const weeks = meta
      .filter((m) => m._id.startsWith('week:'))
      .map((m) => ({ week: Number(m._id.slice(5)), title: m.title || '', goal: m.goal || '', updatedBy: m.updatedBy || null }));
    res.json({ tasks, weeks });
  });

  // scope "own": your own task (anyone). scope "team": a task for every member (team leader only).
  r.post('/tasks', auth, async (req, res) => {
    const week = Number(req.body?.week);
    const text = clean(req.body?.text, TASK_MAX);
    const scope = req.body?.scope === 'team' ? 'team' : 'own';
    if (!validWeek(week)) return bad(res, 'Unknown week');
    if (!text) return bad(res, 'Write the task first');
    if (scope === 'team' && !isLeader(req.user)) return bad(res, 'Only the team leader can add tasks for everyone', 403);
    const task = { _id: `task-${crypto.randomUUID()}`, week, scope, text, userId: req.user._id, name: req.user.name, createdAt: new Date() };
    await store.tasks.add(task);
    res.status(201).json({ task });
  });

  const canEditTask = (task, user) => (task.scope === 'team' ? isLeader(user) : task.userId === user._id);

  r.patch('/tasks/:id', auth, async (req, res) => {
    const task = await store.tasks.get(req.params.id);
    if (!task) return bad(res, 'Task not found', 404);
    if (!canEditTask(task, req.user)) return bad(res, 'You cannot change this task', 403);
    const text = clean(req.body?.text, TASK_MAX);
    if (!text) return bad(res, 'Write the task first');
    await store.tasks.update(task._id, { text });
    res.json({ task: { ...task, text } });
  });

  r.delete('/tasks/:id', auth, async (req, res) => {
    const task = await store.tasks.get(req.params.id);
    if (!task) return bad(res, 'Task not found', 404);
    if (!canEditTask(task, req.user)) return bad(res, 'You cannot delete this task', 403);
    await store.tasks.remove(task._id);
    res.json({ ok: true });
  });

  // The team leader names a week and sets its goal (used for weeks that are not planned yet).
  r.put('/weeks/:n', auth, async (req, res) => {
    const week = Number(req.params.n);
    if (!validWeek(week)) return bad(res, 'Unknown week');
    if (!isLeader(req.user)) return bad(res, 'Only the team leader can edit the week', 403);
    const doc = { title: clean(req.body?.title, 80), goal: clean(req.body?.goal, 300), updatedBy: who(req.user), updatedAt: new Date() };
    await store.meta.set(`week:${week}`, doc);
    res.json({ week, title: doc.title, goal: doc.goal });
  });

  // ---------- Research board ----------

  r.get('/board', async (req, res) => {
    const items = await store.board.list();
    res.json({ datasets: items.filter((i) => i.kind === 'dataset'), papers: items.filter((i) => i.kind === 'paper'), perMember: PAPERS_PER_MEMBER });
  });

  r.post('/board/datasets', auth, async (req, res) => {
    const name = clean(req.body?.name, 120);
    if (!name) return bad(res, 'Give the dataset a name');
    const items = await store.board.list();
    if (items.some((i) => i.kind === 'dataset' && normTitle(i.name) === normTitle(name))) return bad(res, 'That dataset is already on the board');
    const item = {
      _id: crypto.randomUUID(),
      kind: 'dataset',
      name,
      size: clean(req.body?.size, 60),
      notes: clean(req.body?.notes, 300),
      link: cleanUrl(req.body?.link),
      suggested: false,
      addedBy: who(req.user),
      votes: validWeek(Number(req.body?.week)) ? { [Number(req.body.week)]: [req.user._id] } : {},
      chosenWeeks: [],
      createdAt: new Date(),
    };
    await store.board.add(item);
    res.status(201).json({ item });
  });

  // Votes are per week: the team chooses the dataset together every week.
  r.post('/board/datasets/:id/vote', auth, async (req, res) => {
    const week = Number(req.body?.week);
    if (!validWeek(week)) return bad(res, 'Unknown week');
    const item = await store.board.get(req.params.id);
    if (!item || item.kind !== 'dataset') return bad(res, 'Dataset not found', 404);
    const votes = { ...(item.votes || {}) };
    const set = new Set(votes[week] || []);
    if (set.has(req.user._id)) set.delete(req.user._id);
    else set.add(req.user._id);
    votes[week] = [...set];
    await store.board.update(item._id, { votes });
    res.json({ votes });
  });

  // Team leader marks the dataset for a week (one per week; choosing again un-chooses).
  r.post('/board/datasets/:id/choose', auth, async (req, res) => {
    if (!isLeader(req.user)) return bad(res, 'Only the team leader can choose the dataset', 403);
    const week = Number(req.body?.week);
    if (!validWeek(week)) return bad(res, 'Unknown week');
    const item = await store.board.get(req.params.id);
    if (!item || item.kind !== 'dataset') return bad(res, 'Dataset not found', 404);
    const wasChosen = (item.chosenWeeks || []).includes(week);
    for (const other of (await store.board.list()).filter((i) => i.kind === 'dataset' && i._id !== item._id && (i.chosenWeeks || []).includes(week))) {
      await store.board.update(other._id, { chosenWeeks: other.chosenWeeks.filter((w) => w !== week) });
    }
    const chosenWeeks = wasChosen ? item.chosenWeeks.filter((w) => w !== week) : [...(item.chosenWeeks || []), week].sort((a, b) => a - b);
    await store.board.update(item._id, { chosenWeeks, chosenBy: who(req.user) });
    res.json({ chosenWeeks });
  });

  r.delete('/board/datasets/:id', auth, async (req, res) => {
    const item = await store.board.get(req.params.id);
    if (!item || item.kind !== 'dataset') return bad(res, 'Dataset not found', 404);
    if (item.addedBy?.id !== req.user._id && !isLeader(req.user)) return bad(res, 'Only the person who added it or the team leader can remove it', 403);
    if (item.chosenWeeks?.length) return bad(res, 'This dataset is chosen for a week. Un-choose it first.');
    await store.board.remove(item._id);
    res.json({ ok: true });
  });

  // Pick a paper for a week: from the suggested list (ref "#23") or your own (title + link).
  // Each member picks PAPERS_PER_MEMBER papers per week; a paper can only be picked once by the whole team.
  r.post('/board/papers', auth, async (req, res) => {
    const week = Number(req.body?.week);
    if (!validWeek(week)) return bad(res, 'Unknown week');
    const items = await store.board.list();
    const papers = items.filter((i) => i.kind === 'paper');
    if (papers.filter((p) => p.userId === req.user._id && p.week === week).length >= PAPERS_PER_MEMBER) {
      return bad(res, `You already picked ${PAPERS_PER_MEMBER} papers for Week ${week}. Remove one to pick another.`);
    }
    const suggestion = req.body?.ref ? SUGGESTED_PAPERS.find((p) => p.ref === req.body.ref) : null;
    const title = suggestion ? suggestion.title : clean(req.body?.title, 250);
    const link = suggestion ? suggestion.link : cleanUrl(req.body?.link);
    if (!title) return bad(res, 'Write the paper title');
    const taken = papers.find(
      (p) => (suggestion && p.ref === suggestion.ref) || normTitle(p.title) === normTitle(title) || (link && p.link && p.link === link),
    );
    if (taken) {
      const by = taken.userId === req.user._id ? 'You' : taken.name || 'A teammate';
      return bad(res, `${by} already picked this paper (Week ${taken.week}). Choose another one.`, 409);
    }
    const item = {
      _id: crypto.randomUUID(),
      kind: 'paper',
      week,
      ref: suggestion?.ref || null,
      title,
      year: suggestion ? suggestion.year : clean(req.body?.year, 12),
      link,
      local: suggestion?.local || '',
      code: suggestion?.code || cleanUrl(req.body?.code),
      notes: '',
      userId: req.user._id,
      name: req.user.name,
      createdAt: new Date(),
    };
    await store.board.add(item);
    res.status(201).json({ item });
  });

  // The owner adds the code link and a short note (key result, status) as they work.
  r.patch('/board/papers/:id', auth, async (req, res) => {
    const item = await store.board.get(req.params.id);
    if (!item || item.kind !== 'paper') return bad(res, 'Paper not found', 404);
    if (item.userId !== req.user._id) return bad(res, 'Only the person who picked this paper can edit it', 403);
    const patch = {};
    if ('code' in (req.body || {})) patch.code = cleanUrl(req.body.code);
    if ('notes' in (req.body || {})) patch.notes = clean(req.body.notes, 300);
    if ('link' in (req.body || {}) && !item.ref) patch.link = cleanUrl(req.body.link);
    await store.board.update(item._id, patch);
    res.json({ item: { ...item, ...patch } });
  });

  r.delete('/board/papers/:id', auth, async (req, res) => {
    const item = await store.board.get(req.params.id);
    if (!item || item.kind !== 'paper') return bad(res, 'Paper not found', 404);
    if (item.userId !== req.user._id && !isLeader(req.user)) return bad(res, 'Only the person who picked it or the team leader can remove it', 403);
    await store.board.remove(item._id);
    res.json({ ok: true });
  });
}

/** Week number of a plan step or a task id, and whether this user may tick it. */
export async function tickTarget(store, stepId, user, PLAN_STEP_IDS) {
  const planWeekNum = PLAN_STEP_IDS.get(stepId);
  if (planWeekNum) return { week: planWeekNum };
  if (!stepId.startsWith('task-')) return { error: 'Unknown step' };
  const task = await store.tasks.get(stepId);
  if (!task) return { error: 'This task was removed' };
  if (task.scope === 'own' && task.userId !== user._id) return { error: "You can only tick your own tasks", status: 403 };
  return { week: task.week };
}

export { planWeek };
