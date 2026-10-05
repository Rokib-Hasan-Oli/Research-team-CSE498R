import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowRightLeft,
  CalendarDays,
  ChartColumnBig,
  Check,
  CircleHelp,
  Clock,
  Flag,
  Layers,
  ListChecks,
  Presentation,
  Timer,
  Users,
  Route,
} from 'lucide-react';
import { currentWeek, timeLeft, timeUntil, weekStatus, WEEKS } from '../../../shared/weeks.js';
import { Collapse } from '../components/WeekBlocks.jsx';
import { Bar, Card, CardTitle, CodeBlock, Html, MemberTag } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useTeam } from '../context/TeamContext.jsx';
import { api } from '../lib/api.js';
import { useNow } from '../lib/hooks.js';
import { weekStats } from '../lib/progress.js';
import { fmtDate, fmtDeadline, leftLabel } from '../lib/time.js';
import { HANDOFFS, MEMBERS, SHORT, TOTAL_STEPS, workbook } from '../lib/workbook.js';

const TEAM_ID = 'team';

function Hero({ cw, left }) {
  return (
    <section className="hero">
      <div className="hero-text">
        <span className="eyebrow">{workbook.eyebrow}</span>
        <h1>Real-Time Bangla License Plate Recognition</h1>
        <p>
          {MEMBERS.length} members, {WEEKS.length} weeks, 1.5–2.5 days of work per member per week. Open your week, tick
          the steps as you finish them, and the whole team sees the progress live.
        </p>
        <div className="hero-actions">
          <Link to="/my-work" className="btn btn-light">
            <ListChecks size={18} /> My work
          </Link>
          <Link to="/progress" className="btn btn-ghost-light">
            <ChartColumnBig size={18} /> Team progress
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
  const items = [
    { icon: Users, value: MEMBERS.length, label: 'Members' },
    { icon: CalendarDays, value: WEEKS.length, label: 'Weeks' },
    { icon: ListChecks, value: TOTAL_STEPS, label: 'Task steps' },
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

function ThisWeek({ cw, now }) {
  const { users, index } = useTeam();
  const row = workbook.matrix.find((m) => m.week === cw.week);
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
        {cw.status === 'break' ? `Break · W${cw.week} closed, report time` : `This week · W${cw.week} ${row?.phase}`}
      </CardTitle>
      <div className="tw-grid">
        <div>
          <div className="label">Team shows on Tuesday</div>
          <p className="lead">{row?.teamShows}</p>
          <div className="tw-tasks">
            {MEMBERS.map((m) => (
              <Link key={m.key} to={`/plan/${m.key}/${cw.week}`} className={`tw-task b-${m.key}`}>
                <MemberTag member={m.key} />
                <span>{row?.tasks[m.key]}</span>
                <ArrowRight size={16} />
              </Link>
            ))}
          </div>
        </div>
        <div className="tw-progress">
          <div className="label">Live team progress</div>
          {users.length === 0 && <p className="muted small">No accounts yet.</p>}
          {users.map((u) => {
            const s = weekStats(u, cw.week, index);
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
  return (
    <div className="timeline" role="list">
      {workbook.matrix.map((m) => {
        const st = weekStatus(m.week, now);
        return (
          <div key={m.week} role="listitem" className={`tl-item tl-${st} ${m.week === cw.week ? 'current' : ''}`}>
            <span className="tl-num">{st === 'closed' ? <Check size={16} strokeWidth={3} /> : `W${m.week}`}</span>
            <b>{m.phase}</b>
            <small>
              {fmtDate(WEEKS[m.week - 1].start)} → {fmtDate(WEEKS[m.week - 1].end)}, 12 PM
            </small>
          </div>
        );
      })}
    </div>
  );
}

function Roles({ cw }) {
  return (
    <div className="roles">
      {MEMBERS.map((m) => (
        <Link key={m.key} to={`/plan/${m.key}/${cw.week}`} className={`role-card g-${m.key}`}>
          <span className="role-num">Member {m.num}</span>
          <h3>{m.role}</h3>
          <p>{m.summary}</p>
          <dl>
            <dt>Papers</dt>
            <dd>{m.papers}</dd>
            <dt>Time</dt>
            <dd>{m.time}</dd>
          </dl>
          <span className="role-open">
            Open plan <ArrowRight size={16} />
          </span>
        </Link>
      ))}
    </div>
  );
}

function Matrix({ cw }) {
  return (
    <>
      <div className="matrix-wrap">
        <table className="matrix">
          <thead>
            <tr>
              <th>Week</th>
              {MEMBERS.map((m) => (
                <th key={m.key}>
                  <MemberTag member={m.key} short={false} /> {m.role}
                </th>
              ))}
              <th>Team shows on Tuesday</th>
            </tr>
          </thead>
          <tbody>
            {workbook.matrix.map((row) => (
              <tr key={row.week} className={row.week === cw.week ? 'current' : ''}>
                <th scope="row">
                  <span className="wk-badge sm">W{row.week}</span>
                  <span className="wk-phase">{row.phase}</span>
                </th>
                {MEMBERS.map((m) => (
                  <td key={m.key}>
                    <Link to={`/plan/${m.key}/${row.week}`} className={`cell-link c-${m.key}`}>
                      {row.tasks[m.key]}
                    </Link>
                  </td>
                ))}
                <td className="muted">{row.teamShows}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="matrix-mobile">
        {workbook.matrix.map((row) => (
          <Collapse
            key={row.week}
            title={`W${row.week} · ${row.phase}`}
            icon={row.week === cw.week ? Flag : CalendarDays}
            defaultOpen={row.week === cw.week}
          >
            <div className="mm-list">
              {MEMBERS.map((m) => (
                <Link key={m.key} to={`/plan/${m.key}/${row.week}`} className={`tw-task b-${m.key}`}>
                  <MemberTag member={m.key} />
                  <span>{row.tasks[m.key]}</span>
                  <ArrowRight size={16} />
                </Link>
              ))}
              <p className="muted small">
                <b>Team shows:</b> {row.teamShows}
              </p>
            </div>
          </Collapse>
        ))}
      </div>
    </>
  );
}

function Handoffs({ cw }) {
  return (
    <div className="handoffs">
      {HANDOFFS.map((h, i) => (
        <div key={i} className={`handoff-row ${h.week === cw.week ? 'current' : ''}`}>
          <span className="wk-badge sm">W{h.week}</span>
          <MemberTag member={h.member} />
          <Html as="p" html={h.html} />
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
  const now = useNow(30000);
  const cw = currentWeek(now);
  // Between weeks, count down to the next week instead of the closed one.
  const left = cw.status === 'break' || cw.status === 'not-started' ? timeUntil(cw.next.start, now) : timeLeft(cw.week, now);
  return (
    <div className="page">
      <Hero cw={cw} left={left} />
      <Stats cw={cw} left={left} />
      <ThisWeek cw={cw} now={now} />

      <h2 className="section-title">
        <Route size={20} /> 7-week road map
      </h2>
      <Timeline now={now} cw={cw} />

      <h2 className="section-title">
        <Users size={20} /> Who does what
      </h2>
      <Roles cw={cw} />

      <h2 className="section-title">
        <Layers size={20} /> 7 weeks at a glance
      </h2>
      <p className="muted section-sub">Tap any task to see its full plan: goal, steps, code, papers, tips and warnings.</p>
      <Matrix cw={cw} />

      <h2 className="section-title">
        <ArrowRightLeft size={20} /> Hand-offs between members
      </h2>
      <p className="muted section-sub">Work one member must give to another. Late hand-offs block teammates, so they come first.</p>
      <Handoffs cw={cw} />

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
        {SHORT.m1} · {SHORT.m2} · {SHORT.m3} · {SHORT.m4} — CSE/EEE/ETE 498R, NSU ECE
      </p>
    </div>
  );
}
