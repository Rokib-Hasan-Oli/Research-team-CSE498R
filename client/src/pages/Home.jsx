import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  CircleHelp,
  Clock,
  Flag,
  Lightbulb,
  ListChecks,
  Presentation,
  Repeat,
  Route,
  Timer,
  Users,
} from 'lucide-react';
import { currentWeek, timeLeft, timeUntil, weekStatus, WEEKS } from '../../../shared/weeks.js';
import BoardSummary from '../components/BoardSummary.jsx';
import { TaskList } from '../components/TaskList.jsx';
import { Collapse } from '../components/WeekBlocks.jsx';
import { Bar, Card, CardTitle, CodeBlock, Html } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useTeam } from '../context/TeamContext.jsx';
import { api } from '../lib/api.js';
import { useNow } from '../lib/hooks.js';
import { boardWeek, CYCLE_WEEKS, PAPERS_PER_MEMBER, teamTasks, weekInfo } from '../lib/plan.js';
import { weekStats } from '../lib/progress.js';
import { fmtDate, fmtDeadline, leftLabel } from '../lib/time.js';
import { workbook } from '../lib/workbook.js';

const TEAM_ID = 'team';

function Hero({ cw, left }) {
  return (
    <section className="hero">
      <div className="hero-text">
        <span className="eyebrow">{workbook.eyebrow}</span>
        <h1>Real-Time Bangla License Plate Recognition</h1>
        <p>
          For Weeks 1–{CYCLE_WEEKS}, everyone does the same research cycle every week: choose the dataset together, pick {PAPERS_PER_MEMBER} papers each, read and
          take notes, find the code, train the model and compare the results. Tick your tasks and the team sees the progress live.
        </p>
        <div className="hero-actions">
          <Link to="/my-work" className="btn btn-light">
            <ListChecks size={18} /> My work
          </Link>
          <Link to="/board" className="btn btn-ghost-light">
            <BookOpen size={18} /> Research board
          </Link>
        </div>
      </div>
      <div className="hero-side">
        <div className="plate" aria-label="Example Bangladeshi number plate">
          <div className="l1">{workbook.plate[0]}</div>
          <div className="l2">{workbook.plate[1]}</div>
        </div>
        <div className="hero-countdown">
          <Timer size={16} />
          <span>
            {cw.status === 'break' || cw.status === 'not-started' ? (
              <>
                <b>W{cw.next.week}</b> starts in {leftLabel(left).replace(' left', '')}
              </>
            ) : cw.status === 'finished' ? (
              <b>All weeks done</b>
            ) : (
              <>
                <b>W{cw.week}</b> · {leftLabel(left)}
              </>
            )}
          </span>
        </div>
      </div>
      <div className="hero-blob" aria-hidden="true" />
    </section>
  );
}

function Stats({ cw, left }) {
  const { users, board } = useTeam();
  const items = [
    { icon: Users, value: users.length || 4, label: 'Members' },
    { icon: CalendarDays, value: WEEKS.length, label: 'Weeks' },
    { icon: BookOpen, value: board.papers.length, label: 'Papers picked' },
    {
      icon: Clock,
      value: left.days,
      label: cw.status === 'break' || cw.status === 'not-started' ? `Days until W${cw.next.week}` : cw.status === 'finished' ? 'Days left' : `Days left in W${cw.week}`,
    },
  ];
  return (
    <div className="stats">
      {items.map(({ icon: Icon, value, label }) => (
        <div key={label} className="stat">
          <Icon size={20} />
          <b>{value}</b>
          <span>{label}</span>
        </div>
      ))}
    </div>
  );
}

function ThisWeek({ cw }) {
  const team = useTeam();
  const { users } = team;
  const week = weekInfo(cw.week, team);
  const items = [
    ...week.steps.map((s) => ({ id: s.id, html: s.html, kind: 'plan' })),
    ...teamTasks(cw.week, team).map((t) => ({ id: t._id, text: t.text, kind: 'team' })),
  ];
  return (
    <Card className="this-week">
      <CardTitle
        icon={Flag}
        right={
          cw.status === 'break' ? (
            <span className="chip st-behind">W{cw.next.week} opens {fmtDeadline(cw.next.start)}</span>
          ) : (
            <span className="chip st-ok">Due {fmtDeadline(cw.end)}</span>
          )
        }
      >
        {cw.status === 'break' ? `Break · W${cw.week} closed, report time` : `This week · W${cw.week}: ${week.title}`}
      </CardTitle>
      <div className="tw-grid">
        <div>
          {week.goal && <Html as="p" className="lead" html={week.goal} />}
          <div className="label">Everyone's tasks</div>
          {items.length ? <TaskList items={items} readOnly /> : <p className="muted small">Not planned yet. Members can add their own tasks in My Work.</p>}
          <Link to="/my-work" className="link tw-open">
            Open My Work to tick them <ArrowRight size={15} />
          </Link>
        </div>
        <div className="tw-progress">
          <div className="label">Live team progress</div>
          {users.length === 0 && <p className="muted small">No accounts yet.</p>}
          {users.map((u) => {
            const s = weekStats(u, cw.week, team);
            return (
              <div key={u.id} className="mini-row">
                <span className={`dot-m c-${u.member}`} />
                <span className="mini-name">{u.name}</span>
                <Bar pct={s.pct} color={`var(--${u.member})`} />
                <b>{s.pct}%</b>
              </div>
            );
          })}
          <Link to="/progress" className="link">
            Compare everyone <ArrowRight size={15} />
          </Link>
        </div>
      </div>
      {cw.status === 'not-started' && <p className="muted small">Week 1 starts {fmtDeadline(cw.start)}.</p>}
    </Card>
  );
}

function Timeline({ now, cw }) {
  const team = useTeam();
  return (
    <div className="timeline" role="list">
      {WEEKS.map((w) => {
        const st = weekStatus(w.week, now);
        const info = weekInfo(w.week, team);
        return (
          <div key={w.week} role="listitem" className={`tl-item tl-${st} ${w.week === cw.week ? 'current' : ''} ${info.planned ? '' : 'tl-tbd'}`}>
            <span className="tl-num">{st === 'closed' ? <Check size={16} strokeWidth={3} /> : `W${w.week}`}</span>
            <b>{info.title}</b>
            <small>
              {fmtDate(w.start)} → {fmtDate(w.end)}, 12 PM
            </small>
          </div>
        );
      })}
    </div>
  );
}

function HowItWorks() {
  const cards = [
    { icon: Repeat, title: `Same cycle in Weeks 1–${CYCLE_WEEKS}`, text: `Dataset together → ${PAPERS_PER_MEMBER} papers each → notes → code → train → compare.` },
    { icon: ListChecks, title: 'Suggested + your own tasks', text: 'Use the suggested tasks, add your own in My Work, and tick them as you finish.' },
    { icon: BookOpen, title: 'Research board', text: 'Vote for the dataset each week and pick your papers. No paper is picked twice.' },
    { icon: Lightbulb, title: 'Weeks 5–7 come later', text: 'The team leader adds them in the app when the plan is ready.' },
  ];
  return (
    <div className="how-grid">
      {cards.map(({ icon: Icon, title, text }) => (
        <div key={title} className="how-card">
          <Icon size={20} />
          <b>{title}</b>
          <span>{text}</span>
        </div>
      ))}
    </div>
  );
}

function Guides() {
  return (
    <div className="guides">
      {workbook.guides.map((g) => (
        <Card key={g.title} className="guide">
          <h3>{g.title}</h3>
          <ul className="guide-list">
            {g.items.map((h, i) => (
              <Html as="li" key={i} html={h} />
            ))}
          </ul>
          {g.note && <Html as="p" className="note" html={g.note} />}
          {g.code && <CodeBlock caption={g.code.caption} code={g.code.code} />}
        </Card>
      ))}
    </div>
  );
}

function FinalChecklist() {
  const { user } = useAuth();
  const { index, applyStep } = useTeam();
  const [error, setError] = useState('');
  const done = index.get(`${TEAM_ID}:0`)?.steps || {};
  const toggle = async (id) => {
    const next = !done[id];
    applyStep(TEAM_ID, 0, id, next);
    try {
      await api('/progress/step', { method: 'PUT', body: { stepId: id, done: next } });
      setError('');
    } catch (e) {
      applyStep(TEAM_ID, 0, id, !next);
      setError(e.message);
    }
  };
  const count = workbook.final.checklist.filter((c) => done[c.id]).length;
  return (
    <Card>
      <CardTitle icon={ListChecks} right={<span className="muted small">{count}/{workbook.final.checklist.length}</span>}>
        Final checklist (shared by the team)
      </CardTitle>
      <ul className="checks">
        {workbook.final.checklist.map((c) => (
          <li key={c.id}>
            <button type="button" className={`check ${done[c.id] ? 'on' : ''}`} disabled={!user} onClick={() => toggle(c.id)} aria-pressed={!!done[c.id]}>
              <span className="box">{done[c.id] && <Check size={14} strokeWidth={3} />}</span>
              <Html html={c.html} />
            </button>
          </li>
        ))}
      </ul>
      {!user && <p className="muted small">Log in to tick these items.</p>}
      {error && <p className="form-error">{error}</p>}
    </Card>
  );
}

export default function Home() {
  const { user } = useAuth();
  const now = useNow(30000);
  const cw = currentWeek(now);
  // Between weeks, count down to the next week instead of the closed one.
  const left = cw.status === 'break' || cw.status === 'not-started' ? timeUntil(cw.next.start, now) : timeLeft(cw.week, now);
  const bw = boardWeek(now);
  return (
    <div className="page">
      <Hero cw={cw} left={left} />
      <Stats cw={cw} left={left} />
      <HowItWorks />
      <div className="split">
        <div className="col-main">
          <ThisWeek cw={cw} />
        </div>
        <div className="col-side">{bw <= CYCLE_WEEKS && <BoardSummary user={user} week={bw} />}</div>
      </div>

      <h2 className="section-title">
        <Route size={20} /> 7-week road map
      </h2>
      <Timeline now={now} cw={cw} />

      <h2 className="section-title">
        <Clock size={20} /> How we work
      </h2>
      <Guides />

      <h2 className="section-title">
        <Presentation size={20} /> Before the final presentation
      </h2>
      <div className="final-grid">
        <FinalChecklist />
        <Card>
          <CardTitle icon={CircleHelp}>Questions the faculty will likely ask</CardTitle>
          <div className="qa">
            {workbook.final.qa.map((q) => (
              <Collapse key={q.q} title={q.q}>
                <Html as="p" html={q.a} />
              </Collapse>
            ))}
          </div>
        </Card>
      </div>
      <p className="muted small center footer-note">
        CSE/EEE/ETE 498R, NSU ECE · Looking for ideas for later weeks? See the <Link to="/plan/m1/1">original role-based plan</Link>.
      </p>
    </div>
  );
}
