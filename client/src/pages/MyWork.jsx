import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Ban,
  CalendarClock,
  Footprints,
  Hand,
  History,
  KeyRound,
  Lightbulb,
  ListChecks,
  Package,
  Pencil,
  Repeat,
  Sparkles,
  Timer,
  TriangleAlert,
  UserRound,
  Users,
} from 'lucide-react';
import { currentWeek, timeLeft, weekElapsed, weekStatus, WEEKS } from '../../../shared/weeks.js';
import BoardSummary from '../components/BoardSummary.jsx';
import BreakView from '../components/BreakView.jsx';
import NameForm, { isDefaultName } from '../components/NameForm.jsx';
import { AddTask, TaskList } from '../components/TaskList.jsx';
import { Collapse, ListBlock } from '../components/WeekBlocks.jsx';
import { Bar, Card, CardTitle, Html, Ring, Sheet } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useChat } from '../context/ChatContext.jsx';
import { useTeam } from '../context/TeamContext.jsx';
import { api } from '../lib/api.js';
import { maintainItems, suggestionsFor, todayRhythm } from '../lib/guidance.js';
import { useNow } from '../lib/hooks.js';
import { CYCLE_WEEKS, weekInfo } from '../lib/plan.js';
import { carriedSteps, statusOf, weekStats } from '../lib/progress.js';
import { fmtDeadline, leftLabel } from '../lib/time.js';
import { RHYTHM } from '../lib/guides.js';

const TABS = [
  { key: 'you', label: 'For you', icon: Sparkles },
  { key: 'tips', label: 'Tips', icon: Lightbulb },
  { key: 'follow', label: 'Follow', icon: Footprints },
  { key: 'maintain', label: 'Maintain', icon: Repeat },
  { key: 'warn', label: 'Warnings', icon: TriangleAlert },
];

function Countdown({ n, now }) {
  const ws = weekStatus(n, now);
  const t = timeLeft(n, now);
  const w = WEEKS[n - 1];
  const elapsed = Math.round(weekElapsed(n, now) * 100);
  return (
    <Card className="countdown">
      <CardTitle icon={Timer}>Week {n} deadline</CardTitle>
      {ws === 'closed' ? (
        <div className="cd-big closed">
          <b>Closed</b>
          <span>on {fmtDeadline(w.end)}</span>
        </div>
      ) : ws === 'upcoming' ? (
        <div className="cd-big">
          <b>Soon</b>
          <span>opens {fmtDeadline(w.start)}</span>
        </div>
      ) : (
        <>
          <div className="cd-big">
            <b>{t.days}</b>
            <span>{t.days === 1 ? 'day' : 'days'} left this week</span>
          </div>
          <div className="cd-units">
            <div>
              <b>{t.hours}</b>
              <small>hours</small>
            </div>
            <div>
              <b>{t.minutes}</b>
              <small>min</small>
            </div>
            <div>
              <b>{String(t.seconds).padStart(2, '0')}</b>
              <small>sec</small>
            </div>
          </div>
          <Bar pct={elapsed} color="linear-gradient(90deg, var(--accent), var(--pink))" />
          <p className="muted small">
            {elapsed}% of the week has passed · due <b>{fmtDeadline(w.end)}</b>
          </p>
        </>
      )}
    </Card>
  );
}

function BlockedCard({ user, n, stats }) {
  const { applyStatus } = useTeam();
  const navigate = useNavigate();
  const [note, setNote] = useState(stats.note);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');

  const save = async (blocked, text) => {
    applyStatus(user.id, n, blocked, blocked ? text : '');
    try {
      await api('/progress/status', { method: 'PUT', body: { week: n, blocked, note: text } });
      setError('');
      setEditing(false);
    } catch (e) {
      applyStatus(user.id, n, stats.blocked, stats.note);
      setError(e.message);
    }
  };

  return (
    <Card className={stats.blocked ? 'blocked-card on' : 'blocked-card'}>
      <CardTitle icon={Ban}>Stuck on something?</CardTitle>
      {stats.blocked && !editing ? (
        <>
          <p>
            <b>You are marked as blocked.</b> {stats.note && <span className="muted">“{stats.note}”</span>}
          </p>
          <div className="row-btns">
            <button
              type="button"
              className="btn btn-primary sm"
              onClick={() => navigate('/chat', { state: { prefill: `Help needed (W${n}): ${stats.note || ''}`.trim(), tag: 'help', week: n } })}
            >
              <Hand size={15} /> Ask in chat
            </button>
            <button type="button" className="btn btn-soft sm" onClick={() => save(false, '')}>
              I'm unblocked
            </button>
          </div>
        </>
      ) : editing ? (
        <form
          className="form"
          onSubmit={(e) => {
            e.preventDefault();
            save(true, note);
          }}
        >
          <textarea rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What is blocking you? (the team sees this on Progress)" />
          <div className="row-btns">
            <button className="btn btn-danger sm">Mark me blocked</button>
            <button type="button" className="btn btn-soft sm" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <>
          <p className="muted small">Mark yourself blocked so the team can see it and help. Blocked for more than a day? Tell the team leader.</p>
          <button type="button" className="btn btn-soft sm" onClick={() => setEditing(true)}>
            <Ban size={15} /> I'm blocked
          </button>
        </>
      )}
      {error && <p className="form-error">{error}</p>}
    </Card>
  );
}

function Guidance({ week, stats, now, onAction, ...extra }) {
  const [tab, setTab] = useState('you');
  const items = suggestionsFor({ week, stats, now, ...extra });
  return (
    <Card className="guidance">
      <div className="tabs" role="tablist">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} className={tab === key ? 'on' : ''} onClick={() => setTab(key)}>
            <Icon size={15} /> {label}
          </button>
        ))}
      </div>
      <div className="tab-body">
        {tab === 'you' && (
          <ul className="advice">
            {items.map((s, i) => (
              <li key={i} className={`tone-${s.tone}`}>
                {s.text}
                {s.action && (
                  <button type="button" className="advice-btn" onClick={() => onAction(s)}>
                    {s.action === 'chat' ? 'Open chat' : s.action === 'board' ? 'Open Research board' : 'Message'} →
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        {tab === 'tips' && (
          <ul className="advice">
            {week.tips.length ? (
              week.tips.map((h, i) => <Html as="li" key={i} className="tone-ok" html={h} />)
            ) : (
              <li className="tone-info">No tips for this week yet.</li>
            )}
          </ul>
        )}
        {tab === 'follow' && (
          <>
            <div className="today">
              <small>Today</small>
              <p>{todayRhythm(now, week)}</p>
            </div>
            <ol className="rhythm">
              {RHYTHM.steps.map((st) => (
                <li key={st.title}>
                  <b>{st.when}</b>: <Html html={st.html} />
                </li>
              ))}
            </ol>
            <p className="muted small">On this site each week closes Monday 12:00 PM, and the next week opens Tuesday 12:00 PM.</p>
          </>
        )}
        {tab === 'maintain' && (
          <ul className="advice">
            {maintainItems().map((h, i) => (
              <Html as="li" key={i} className="tone-info" html={h} />
            ))}
          </ul>
        )}
        {tab === 'warn' && (
          <ul className="advice">
            {week.warnings.length ? (
              week.warnings.map((h, i) => <Html as="li" key={i} className="tone-danger" html={h} />)
            ) : (
              <li className="tone-info">No warnings for this week yet.</li>
            )}
          </ul>
        )}
      </div>
    </Card>
  );
}

/** Team leader: set the title and goal of a week (mainly for weeks that are not planned yet). */
function WeekEditor({ open, onClose, week, custom, onSaved }) {
  const [f, setF] = useState({ title: '', goal: '' });
  const [error, setError] = useState('');
  useEffect(() => {
    if (open) setF({ title: custom?.title || '', goal: custom?.goal || '' });
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Sheet open={open} onClose={onClose} title={`Edit Week ${week.week}`}>
      <form
        className="form"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await api(`/weeks/${week.week}`, { method: 'PUT', body: f });
            await onSaved();
            onClose();
          } catch (err) {
            setError(err.message);
          }
        }}
      >
        <p className="muted small">
          {week.builtIn
            ? 'This week already has a built-in plan. A title and goal here replace the built-in ones for everyone.'
            : 'Give this week a title and goal. Then add team tasks in the “Suggested for everyone” list.'}
        </p>
        <label className="field">
          <span>Week title</span>
          <input value={f.title} maxLength={80} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="e.g. Build the demo app" />
        </label>
        <label className="field">
          <span>Goal</span>
          <textarea rows={3} maxLength={300} value={f.goal} onChange={(e) => setF({ ...f, goal: e.target.value })} placeholder="What should be finished by the end of the week?" />
        </label>
        <p className="muted small">Leave both empty to go back to the built-in text.</p>
        {error && <p className="form-error">{error}</p>}
        <button className="btn btn-primary">Save week</button>
      </form>
    </Sheet>
  );
}

export default function MyWork() {
  const { user } = useAuth();
  const team = useTeam();
  const { users, board, applyStep, reload } = team;
  const { unreadMentions } = useChat();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const now = useNow(1000);
  const cw = currentWeek(now);
  const requested = Number(params.get('week')) || null;
  // Between weeks (and after the last one) My Work shows the break screen unless a week is picked.
  const onBreak = !requested && (cw.status === 'break' || cw.status === 'finished');
  const n = Math.min(WEEKS.length, Math.max(1, requested || cw.week));
  const week = weekInfo(n, team);
  const stats = weekStats(user, n, team);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');
  const [nameOpen, setNameOpen] = useState(false);
  const [weekEdit, setWeekEdit] = useState(false);

  const isOpen = weekStatus(n, now) === 'open';
  const carried = isOpen ? carriedSteps(user, n, team, now) : [];
  // Carried tasks ticked during this visit stay visible as done, so the list doesn't jump.
  const [keptCarried, setKeptCarried] = useState({});
  useEffect(() => setKeptCarried({}), [n]);
  const openIds = new Set(carried.map((c) => c.id));
  const keptDone = Object.values(keptCarried).filter((s) => !openIds.has(s.id));
  const carriedShown = [...carried, ...keptDone]
    .sort((a, b) => a.week - b.week || a.num - b.num)
    .map((c) => ({ ...c, badge: `W${c.week}` }));
  const carriedDone = Object.fromEntries(keptDone.map((s) => [s.id, true]));

  const mates = users.filter((u) => u.id !== user.id);
  const mateStats = mates.map((u) => ({ u, s: weekStats(u, n, team) }));
  const teamAvg = users.length ? Math.round(users.reduce((sum, u) => sum + weekStats(u, n, team).pct, 0) / users.length) : null;
  const behindMates = mateStats.filter(({ s }) => ['behind', 'blocked', 'late'].includes(statusOf(s, n, now).key)).map(({ u }) => u.name);
  // This week's Research board (dataset vote + paper picks), for the reminders in "For you".
  const research = {
    papersMine: board.papers.filter((p) => p.userId === user.id && p.week === n).length,
    perMember: board.perMember || 2,
    datasetChosen: board.datasets.some((d) => (d.chosenWeeks || []).includes(n)),
    votedDataset: board.datasets.some((d) => d.votes?.[n]?.includes(user.id)),
  };

  const toggle = async (item, done) => {
    setBusy(item.id);
    applyStep(user.id, item.week, item.id, done);
    try {
      await api('/progress/step', { method: 'PUT', body: { stepId: item.id, done } });
      setError('');
    } catch (e) {
      applyStep(user.id, item.week, item.id, !done);
      setError(e.message);
    } finally {
      setBusy(null);
    }
  };
  const toggleCarried = (item, done) => {
    if (done) setKeptCarried((k) => ({ ...k, [item.id]: item }));
    toggle(item, done);
  };

  const addTask = async (scope, text) => {
    await api('/tasks', { method: 'POST', body: { week: n, text, scope } });
    await reload();
  };
  const editTask = async (item, text) => {
    try {
      await api(`/tasks/${item.id}`, { method: 'PATCH', body: { text } });
      await reload();
    } catch (e) {
      setError(e.message);
    }
  };
  const deleteTask = async (item) => {
    try {
      await api(`/tasks/${item.id}`, { method: 'DELETE' });
      await reload();
    } catch (e) {
      setError(e.message);
    }
  };

  const onAction = (s) => {
    if (s.action === 'chat') navigate('/chat', { state: { week: s.week } });
    else if (s.action === 'board') navigate('/board');
  };

  const firstName = user.name.split(' ')[0];
  const allDone = stats.total > 0 && stats.done === stats.total;
  const betweenWeeks = cw.status === 'break' || cw.status === 'finished';
  const suggested = stats.items.filter((i) => i.kind !== 'own');
  const own = stats.items.filter((i) => i.kind === 'own');

  const banners = (
    <>
      {user.mustChangePassword && (
        <Link to="/account" className="banner warn">
          <KeyRound size={18} />
          <span>You are still using the first-login password. Tap here to set your own (2–10 characters).</span>
        </Link>
      )}
      {isDefaultName(user.name) && (
        <button type="button" className="banner info" onClick={() => setNameOpen(true)}>
          <UserRound size={18} />
          <span>Add your real name so teammates know who you are and can @mention you in chat.</span>
        </button>
      )}
    </>
  );

  const weekChips = (
    <div className="week-chips scroll" aria-label="Choose week">
      {betweenWeeks && (
        <button type="button" className={`wchip now ${onBreak ? 'on' : ''}`} onClick={() => setParams({})}>
          ⏸ {cw.status === 'finished' ? 'Final' : 'Break'}
        </button>
      )}
      {WEEKS.map((w) => {
        const s = weekStats(user, w.week, team);
        const isNow = cw.status === 'open' && w.week === cw.week;
        return (
          <button
            key={w.week}
            type="button"
            className={`wchip ${!onBreak && w.week === n ? 'on' : ''} ${isNow ? 'now' : ''}`}
            onClick={() => setParams(isNow ? {} : { week: String(w.week) })}
          >
            W{w.week}
            <i style={{ width: `${s.pct}%` }} />
          </button>
        );
      })}
    </div>
  );

  const nameSheet = (
    <Sheet open={nameOpen} onClose={() => setNameOpen(false)} title="Your name">
      <NameForm onSaved={() => setTimeout(() => setNameOpen(false), 800)} />
    </Sheet>
  );

  if (onBreak) {
    return (
      <div className="page">
        {banners}
        {weekChips}
        <BreakView user={user} cw={cw} now={now} team={team} />
        {nameSheet}
      </div>
    );
  }

  return (
    <div className="page">
      {banners}

      <section className={`greet g-${user.member}`}>
        <div>
          <span className="role-num">
            Week {n} · {week.title}
          </span>
          <h2>
            Hey {firstName}!
            <button type="button" className="name-edit" onClick={() => setNameOpen(true)} aria-label="Change your name">
              <Pencil size={15} />
            </button>
          </h2>
          <p>{stats.total ? `${stats.done} of ${stats.total} tasks done` : 'No tasks yet for this week'}</p>
          <span className="greet-due">
            <Timer size={14} />
            {isOpen
              ? `${leftLabel(timeLeft(n, now))} · due ${fmtDeadline(WEEKS[n - 1].end)}`
              : weekStatus(n, now) === 'closed'
                ? 'Week closed'
                : `Opens ${fmtDeadline(WEEKS[n - 1].start)}`}
          </span>
        </div>
        <Ring pct={stats.pct} size={84} stroke={8} color="#fff" sub={`${stats.done}/${stats.total}`} />
      </section>

      {weekChips}

      <div className="mw-grid">
        <div className="mw-steps col-main">
          <Card>
            {carriedShown.length > 0 && (
              <div className="carried">
                <div className="steps-head">
                  <h4>
                    <History size={17} /> Carried over from earlier weeks
                  </h4>
                  <span className={`chip ${carried.length ? 'st-late' : 'st-done'}`}>{carried.length ? `${carried.length} left` : 'All caught up'}</span>
                </div>
                <p className="muted small">These were not finished before their deadline. Do them first.</p>
                <TaskList items={carriedShown} doneMap={carriedDone} onToggle={toggleCarried} busy={busy} numbered={false} />
              </div>
            )}

            <div className="week-head">
              <div>
                <small className="label">Goal of the week</small>
                {week.goal ? <Html as="p" className="week-goal" html={week.goal} /> : <p className="week-goal muted">Not planned yet.</p>}
              </div>
              {user.isLeader && (
                <button type="button" className="btn btn-soft sm" onClick={() => setWeekEdit(true)}>
                  <CalendarClock size={14} /> Edit week
                </button>
              )}
            </div>

            {allDone && <div className="celebrate">🎉 Week {n} complete! Every task is ticked.</div>}

            <div className="steps-head">
              <h4>
                <ListChecks size={17} /> Suggested for everyone
              </h4>
              <span className="muted small">
                {suggested.filter((i) => stats.doneMap[i.id]).length}/{suggested.length} done
              </span>
            </div>
            {suggested.length ? (
              <TaskList
                items={suggested}
                doneMap={stats.doneMap}
                onToggle={toggle}
                busy={busy}
                canManage={(item) => item.kind === 'team' && user.isLeader}
                onEdit={editTask}
                onDelete={deleteTask}
              />
            ) : (
              <p className="muted small empty-tasks">
                {week.planned ? 'No suggested tasks.' : 'This week is not planned yet. The team leader will add tasks later. You can add your own below.'}
              </p>
            )}
            {user.isLeader && <AddTask placeholder={`Add a task for everyone in Week ${n}…`} label="Team task" onAdd={(t) => addTask('team', t)} />}

            <div className="steps-head own-head">
              <h4>
                <UserRound size={17} /> My own tasks
              </h4>
              <span className="muted small">
                {own.filter((i) => stats.doneMap[i.id]).length}/{own.length} done
              </span>
            </div>
            {own.length > 0 && (
              <TaskList items={own} doneMap={stats.doneMap} onToggle={toggle} busy={busy} canManage={() => true} onEdit={editTask} onDelete={deleteTask} numbered={false} />
            )}
            <AddTask placeholder={own.length ? 'Add another task…' : 'Add your own task, e.g. “Run paper 1 code on Colab”'} onAdd={(t) => addTask('own', t)} />
            {error && <p className="form-error">{error}</p>}
          </Card>

          {n <= CYCLE_WEEKS && <BoardSummary user={user} week={n} />}

          {(week.timePlan.length > 0 || week.show.length > 0) && (
            <Collapse title="Time plan and what to show" icon={Package} defaultOpen={false}>
              <ListBlock week={week} field="timePlan" />
              <ListBlock week={week} field="show" />
              <ListBlock week={week} field="faculty" />
            </Collapse>
          )}
        </div>

        <div className="mw-more col-main" />

        <div className="mw-side col-side">
          <Countdown n={n} now={now} />
          <Guidance
            week={week}
            stats={stats}
            now={now}
            onAction={onAction}
            behindMates={behindMates}
            teamAvg={teamAvg}
            carried={carried}
            mentions={unreadMentions}
            research={n <= CYCLE_WEEKS ? research : null}
          />
          <BlockedCard key={`${n}-${stats.blocked}`} user={user} n={n} stats={stats} />
          <Card>
            <CardTitle icon={Users} right={<Link to="/progress" className="link small">See all</Link>}>
              You vs the team
            </CardTitle>
            <div className="mini-row me">
              <span className={`dot-m c-${user.member}`} />
              <span className="mini-name">You</span>
              <Bar pct={stats.pct} color={`var(--${user.member})`} marker={teamAvg} />
              <b>{stats.pct}%</b>
            </div>
            {mateStats.map(({ u, s }) => (
              <div key={u.id} className="mini-row">
                <span className={`dot-m c-${u.member}`} />
                <span className="mini-name">{u.name}</span>
                <Bar pct={s.pct} color={`var(--${u.member})`} />
                <b>{s.pct}%</b>
              </div>
            ))}
            {teamAvg != null && <p className="muted small">Team average this week: {teamAvg}% (the line on your bar).</p>}
          </Card>
        </div>
      </div>
      <WeekEditor open={weekEdit} onClose={() => setWeekEdit(false)} week={week} custom={team.weekMeta.find((w) => w.week === n)} onSaved={reload} />
      {nameSheet}
    </div>
  );
}
