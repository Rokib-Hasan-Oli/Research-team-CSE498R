import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Ban,
  BookOpen,
  Bug,
  CalendarDays,
  Code,
  Footprints,
  Hand,
  KeyRound,
  Lightbulb,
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
import BreakView from '../components/BreakView.jsx';
import Connections from '../components/Connections.jsx';
import NameForm, { isDefaultName } from '../components/NameForm.jsx';
import { CarriedSteps, CodeSnippets, Collapse, Errors, Goal, Handoff, ListBlock, Papers, Steps } from '../components/WeekBlocks.jsx';
import { Bar, Card, CardTitle, Html, Ring, Sheet } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useChat } from '../context/ChatContext.jsx';
import { useTeam } from '../context/TeamContext.jsx';
import { api } from '../lib/api.js';
import { connectionsFor } from '../lib/connections.js';
import { maintainItems, suggestionsFor, todayRhythm } from '../lib/guidance.js';
import { useNow } from '../lib/hooks.js';
import { carriedSteps, statusOf, weekStats } from '../lib/progress.js';
import { fmtDeadline, leftLabel } from '../lib/time.js';
import { getWeek, MEMBER, workbook } from '../lib/workbook.js';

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
              onClick={() => navigate('/chat', { state: { prefill: `Help needed (W${n}): ${stats.note || ''}`.trim(), tag: 'help' } })}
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

function Guidance({ week, stats, now, memberKey, onAction, ...extra }) {
  const [tab, setTab] = useState('you');
  const items = suggestionsFor({ week, stats, now, ...extra });
  const rhythm = workbook.guides[0];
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
                    {s.action === 'chat' ? 'Open chat' : 'Message'} →
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        {tab === 'tips' && (
          <ul className="advice">
            {week.tips.map((h, i) => (
              <Html as="li" key={i} className="tone-ok" html={h} />
            ))}
            {week.errors.length > 0 && <li className="tone-info">{week.errors.length} known errors and their fixes are listed under “Possible errors and fixes”.</li>}
          </ul>
        )}
        {tab === 'follow' && (
          <>
            <div className="today">
              <small>Today</small>
              <p>{todayRhythm(now, week)}</p>
            </div>
            <ol className="rhythm">
              {rhythm.items.map((h, i) => (
                <Html as="li" key={i} html={h} />
              ))}
            </ol>
            <p className="muted small">On this site each week closes Monday 12:00 PM, and the next week opens Tuesday 12:00 PM.</p>
          </>
        )}
        {tab === 'maintain' && (
          <ul className="advice">
            {maintainItems(memberKey, week.week).map((h, i) => (
              <Html as="li" key={i} className="tone-info" html={h} />
            ))}
          </ul>
        )}
        {tab === 'warn' && (
          <ul className="advice">
            {week.warnings.map((h, i) => (
              <Html as="li" key={i} className="tone-danger" html={h} />
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}

export default function MyWork() {
  const { user } = useAuth();
  const { users, index, applyStep } = useTeam();
  const { unreadMentions } = useChat();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const now = useNow(1000);
  const cw = currentWeek(now);
  const requested = Number(params.get('week')) || null;
  // Between weeks (and after the last one) My Work shows the break screen unless a week is picked.
  const onBreak = !requested && (cw.status === 'break' || cw.status === 'finished');
  const n = Math.min(WEEKS.length, Math.max(1, requested || cw.week));
  const base = getWeek(user.member, n);
  const week = useMemo(() => ({ ...base, endAt: WEEKS[n - 1].end }), [base, n]);
  const stats = weekStats(user, n, index);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');
  const [nameOpen, setNameOpen] = useState(false);
  const member = MEMBER[user.member];

  const isOpen = weekStatus(n, now) === 'open';
  const carried = isOpen ? carriedSteps(user, n, index, now) : [];
  // Carried steps ticked during this visit stay visible as done, so the list doesn't jump.
  const [keptCarried, setKeptCarried] = useState({});
  useEffect(() => setKeptCarried({}), [n]);
  const openIds = new Set(carried.map((c) => c.id));
  const keptDone = Object.values(keptCarried).filter((s) => !openIds.has(s.id));
  const carriedShown = [...carried, ...keptDone].sort((a, b) => a.week - b.week || a.num - b.num);
  const carriedDone = Object.fromEntries(keptDone.map((s) => [s.id, true]));
  const connections = useMemo(() => connectionsFor(user.member, n), [user.member, n]);
  const mateOf = (memberKey) => users.find((u) => u.member === memberKey && u.id !== user.id);
  const nameOf = (memberKey) => mateOf(memberKey)?.name || memberKey.toUpperCase();

  const mates = users.filter((u) => u.id !== user.id);
  const mateStats = mates.map((u) => ({ u, s: weekStats(u, n, index) }));
  const teamAvg = users.length
    ? Math.round(users.reduce((sum, u) => sum + weekStats(u, n, index).pct, 0) / users.length)
    : null;
  const behindMates = mateStats
    .filter(({ s }) => ['behind', 'blocked', 'late'].includes(statusOf(s, n, now).key))
    .map(({ u }) => u.name);

  // stepWeek: the week a step belongs to (carried-over steps belong to an earlier week).
  const toggle = async (stepId, done, stepWeek = n) => {
    setBusy(stepId);
    applyStep(user.id, stepWeek, stepId, done);
    try {
      await api('/progress/step', { method: 'PUT', body: { stepId, done } });
      setError('');
    } catch (e) {
      applyStep(user.id, stepWeek, stepId, !done);
      setError(e.message);
    } finally {
      setBusy(null);
    }
  };

  const toggleCarried = (step, done) => {
    if (done) setKeptCarried((k) => ({ ...k, [step.id]: step }));
    toggle(step.id, done, step.week);
  };

  const messageMate = (mate) => navigate('/chat', { state: { prefill: `@${mate.name} `, week: n } });
  const onAction = (s) => {
    if (s.action === 'chat') return navigate('/chat', { state: { week: s.week } });
    const mate = mateOf(s.member);
    if (mate) messageMate(mate);
    else navigate('/chat', { state: { week: n } });
  };

  if (!base) {
    return (
      <div className="page narrow">
        <Card>Your account is not linked to a workbook role (m1–m4). Ask the team leader to fix it in server/src/members.js.</Card>
      </div>
    );
  }

  const firstName = user.name.split(' ')[0];
  const allDone = stats.total > 0 && stats.done === stats.total;
  const betweenWeeks = cw.status === 'break' || cw.status === 'finished';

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
        const s = weekStats(user, w.week, index);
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
        <BreakView user={user} cw={cw} now={now} index={index} users={users} />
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
            {member.role} · Week {n} · {week.phase}
          </span>
          <h2>
            Hey {firstName}!
            <button type="button" className="name-edit" onClick={() => setNameOpen(true)} aria-label="Change your name">
              <Pencil size={15} />
            </button>
          </h2>
          <p>{week.title}</p>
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
            <CarriedSteps steps={carriedShown} doneMap={carriedDone} onToggle={toggleCarried} busy={busy} />
            <Goal week={week} />
            <Handoff week={week} />
            {allDone && <div className="celebrate">🎉 Week {n} complete! Every step is ticked.</div>}
            <Steps week={week} doneMap={stats.doneMap} onToggle={toggle} busy={busy} />
            {error && <p className="form-error">{error}</p>}
          </Card>
        </div>

        <div className="mw-more col-main">
          <Card>
            <ListBlock week={week} field="timePlan" />
          </Card>

          <Collapse title="What to deliver" icon={Package} defaultOpen>
            <ListBlock week={week} field="show" />
            <ListBlock week={week} field="faculty" />
            <ListBlock week={week} field="github" />
            <ListBlock week={week} field="expected" />
          </Collapse>
          {week.papers.length > 0 && (
            <Collapse title="Papers to read" icon={BookOpen} count={week.papers.length}>
              <Papers week={week} />
            </Collapse>
          )}
          {week.code.length > 0 && (
            <Collapse title="Code you can start from" icon={Code} count={week.code.length}>
              <CodeSnippets week={week} />
            </Collapse>
          )}
          <Collapse title="Possible errors and fixes" icon={Bug} count={week.errors.length}>
            <Errors week={week} />
          </Collapse>
        </div>

        <div className="mw-side col-side">
          <Countdown n={n} now={now} />
          <Guidance
            week={week}
            stats={stats}
            now={now}
            memberKey={user.member}
            onAction={onAction}
            behindMates={behindMates}
            teamAvg={teamAvg}
            carried={carried}
            connections={connections}
            mentions={unreadMentions}
            nameOf={nameOf}
          />
          <Connections memberKey={user.member} week={n} users={users} onMessage={messageMate} />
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
          <Link to={`/plan/${user.member}/${n}`} className="link small center-link">
            <CalendarDays size={15} /> Open this week as a plain page
          </Link>
        </div>
      </div>
      {nameSheet}
    </div>
  );
}
