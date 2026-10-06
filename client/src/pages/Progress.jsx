import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, Ban, ChartColumnBig, ChevronDown, Grid3x3, History, Timer, Trophy, Users } from 'lucide-react';
import { currentWeek, timeLeft, timeUntil, weekElapsed, weekStatus, WEEKS } from '../../../shared/weeks.js';
import { TaskList } from '../components/TaskList.jsx';
import { Avatar, Bar, Card, CardTitle, Loading, Ring, shareOnWhatsApp, StatusChip, WhatsAppIcon } from '../components/ui.jsx';
import { useTeam } from '../context/TeamContext.jsx';
import { useNow } from '../lib/hooks.js';
import { carriedSteps, overallStats, recentActivity, statusOf, weekStats } from '../lib/progress.js';
import { siteUrl } from '../lib/text.js';
import { ago, fmtDate, fmtDeadline, leftLabel } from '../lib/time.js';
import { memberLabel, memberTag, taskText, weekInfo } from '../lib/plan.js';

function summaryText(users, team, n, now) {
  const lines = users.map((u) => {
    const s = weekStats(u, n, team);
    const st = statusOf(s, n, now);
    return `• ${u.name} (${memberTag(u.member)}): ${s.done}/${s.total} tasks, ${s.pct}% · ${st.label}`;
  });
  return [`*498R team progress · Week ${n}*`, `Deadline: ${fmtDeadline(WEEKS[n - 1].end)} (${leftLabel(timeLeft(n, now))})`, '', ...lines, '', siteUrl('/progress')].join('\n');
}

function MemberCard({ u, n, team, now }) {
  const [open, setOpen] = useState(false);
  const s = weekStats(u, n, team);
  const st = statusOf(s, n, now);
  const week = weekInfo(n, team);
  const papers = team.board.papers.filter((p) => p.userId === u.id && p.week === n);
  const carried = weekStatus(n, now) === 'open' ? carriedSteps(u, n, team, now) : [];
  return (
    <Card className={`member-card b-${u.member}`}>
      <div className="mc-head">
        <Avatar name={u.name} member={u.member} size={46} />
        <div className="mc-name">
          <b>{u.name}</b>
          <small>{memberLabel(u.member)}</small>
        </div>
        <Ring pct={s.pct} size={58} stroke={6} color={`var(--${u.member})`} />
      </div>
      <div className="mc-meta">
        <StatusChip status={st} />
        <span className="muted small">
          {s.done}/{s.total} tasks
        </span>
        <span className="muted small">· last tick {ago(s.lastAt, now)}</span>
      </div>
      {carried.length > 0 && (
        <p className="carried-note">
          <History size={15} /> {carried.length} unfinished task{carried.length > 1 ? 's' : ''} carried over from{' '}
          {[...new Set(carried.map((c) => `W${c.week}`))].join(', ')}
        </p>
      )}
      {s.blocked && (
        <p className="blocked-note">
          <Ban size={15} /> Blocked{s.note ? `: ${s.note}` : ''}
        </p>
      )}
      <p className="mc-task">{week.title}</p>
      {papers.length > 0 && (
        <ul className="mc-papers">
          {papers.map((p) => (
            <li key={p._id}>
              {p.ref && <span className="paper-num">{p.ref}</span>} {p.title}
              {p.code && (
                <a href={p.code} target="_blank" rel="noopener noreferrer" className="chip st-ok">
                  code
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="link small" onClick={() => setOpen(!open)} aria-expanded={open}>
        {open ? 'Hide tasks' : 'See tasks'} <ChevronDown size={15} className={open ? 'flip' : ''} />
      </button>
      {open &&
        (s.items.length ? (
          <TaskList items={s.items.map((i) => (i.kind === 'own' ? { ...i, badge: 'Own' } : i))} doneMap={s.doneMap} readOnly />
        ) : (
          <p className="muted small">No tasks for this week yet.</p>
        ))}
    </Card>
  );
}

function Comparison({ users, team, n, now }) {
  const ws = weekStatus(n, now);
  const pace = ws === 'open' ? Math.round(weekElapsed(n, now) * 100) : null;
  const rows = users.map((u) => ({ u, s: weekStats(u, n, team) })).sort((a, b) => b.s.pct - a.s.pct || (a.s.lastAt || 0) - (b.s.lastAt || 0));
  return (
    <Card>
      <CardTitle icon={Trophy} right={pace != null && <span className="muted small">┃ = expected by now ({pace}%)</span>}>
        Week {n} comparison
      </CardTitle>
      <div className="compare">
        {rows.map(({ u, s }, i) => (
          <div key={u.id} className="cmp-row">
            <span className="cmp-rank">{i + 1}</span>
            <Avatar name={u.name} member={u.member} size={32} />
            <div className="cmp-main">
              <div className="cmp-label">
                <b>{u.name}</b>
                <span className="muted small">{memberTag(u.member)}</span>
                <span className="cmp-val">
                  {s.done}/{s.total} · {s.pct}%
                </span>
              </div>
              <Bar pct={s.pct} color={`var(--${u.member})`} marker={pace} />
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

function Heatmap({ users, team, now, onPick }) {
  return (
    <Card>
      <CardTitle icon={Grid3x3}>All weeks</CardTitle>
      <div className="heat-wrap">
        <table className="heat">
          <thead>
            <tr>
              <th>Member</th>
              {WEEKS.map((w) => (
                <th key={w.week}>W{w.week}</th>
              ))}
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const o = overallStats(u, team);
              return (
                <tr key={u.id}>
                  <th scope="row">
                    <span className={`dot-m c-${u.member}`} /> {u.name}
                  </th>
                  {WEEKS.map((w) => {
                    const s = weekStats(u, w.week, team);
                    const st = weekStatus(w.week, now);
                    return (
                      <td key={w.week}>
                        <button
                          type="button"
                          className={`heat-cell ${st}`}
                          style={{ '--p': s.pct / 100, '--c': `var(--${u.member})` }}
                          onClick={() => onPick(w.week)}
                          title={`${u.name} · W${w.week}: ${s.done}/${s.total}`}
                        >
                          {st === 'upcoming' && s.pct === 0 ? '·' : `${s.pct}`}
                        </button>
                      </td>
                    );
                  })}
                  <td className="heat-total">{o.pct}%</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="muted small">Numbers are % of tasks done (suggested + own). Tap a cell to open that week.</p>
    </Card>
  );
}

function Feed({ users, team, now }) {
  const items = recentActivity(users, team, 12);
  return (
    <Card>
      <CardTitle icon={Activity}>Recent activity</CardTitle>
      {items.length === 0 ? (
        <p className="muted small">No ticks yet. When someone finishes a task it shows up here.</p>
      ) : (
        <ul className="feed">
          {items.map((it, i) => (
            <li key={i}>
              <Avatar name={it.user.name} member={it.user.member} size={30} />
              <div>
                <p>
                  <b>{it.user.name}</b> finished a W{it.week} task
                </p>
                <small className="muted clamp">{taskText(it.item)}</small>
              </div>
              <time className="muted small">{ago(it.at, now)}</time>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export default function Progress() {
  const team = useTeam();
  const { users, loaded, error } = team;
  const now = useNow(30000);
  const cw = currentWeek(now);
  const [n, setN] = useState(cw.week);

  if (!loaded) return <Loading />;

  const all = users.map((u) => weekStats(u, n, team));
  const done = all.reduce((x, s) => x + s.done, 0);
  const total = all.reduce((x, s) => x + s.total, 0);
  const teamPct = total ? Math.round((done / total) * 100) : 0;
  const blocked = users.filter((u, i) => all[i].blocked);
  const ws = weekStatus(n, now);

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h2>
            <ChartColumnBig size={22} /> Team progress
          </h2>
          <p className="muted">See how everyone is doing on their weekly tasks, and who might need help.</p>
        </div>
        <button type="button" className="btn btn-whatsapp" onClick={() => shareOnWhatsApp(summaryText(users, team, n, now))}>
          <WhatsAppIcon /> Share on WhatsApp
        </button>
      </div>
      {error && <p className="form-error">{error}</p>}

      <div className="week-chips scroll">
        {WEEKS.map((w) => (
          <button key={w.week} type="button" className={`wchip ${w.week === n ? 'on' : ''} ${w.week === cw.week ? 'now' : ''}`} onClick={() => setN(w.week)}>
            W{w.week}
          </button>
        ))}
      </div>

      <div className="summary-row">
        <Card className="sum-card">
          <Ring pct={teamPct} size={76} stroke={8} />
          <div>
            <b>Team · Week {n}</b>
            <span className="muted small">
              {done} of {total} tasks done
            </span>
          </div>
        </Card>
        <Card className="sum-card">
          <span className="sum-icon">
            <Timer size={22} />
          </span>
          <div>
            <b>
              {cw.status === 'break' && n === cw.week
                ? `Break · W${cw.next.week} in ${leftLabel(timeUntil(cw.next.start, now)).replace(' left', '')}`
                : ws === 'closed'
                  ? 'Closed'
                  : ws === 'upcoming'
                    ? 'Not started'
                    : leftLabel(timeLeft(n, now))}
            </b>
            <span className="muted small">
              {fmtDate(WEEKS[n - 1].start)} → {fmtDeadline(WEEKS[n - 1].end)}
            </span>
          </div>
        </Card>
        <Card className="sum-card">
          <span className="sum-icon">
            <Users size={22} />
          </span>
          <div>
            <b>{users.filter((u, i) => all[i].total && all[i].done === all[i].total).length} of {users.length} finished</b>
            <span className="muted small">{blocked.length ? `${blocked.map((u) => u.name).join(', ')} blocked` : 'Nobody is blocked'}</span>
          </div>
        </Card>
      </div>

      <Comparison users={users} team={team} n={n} now={now} />

      <div className="member-grid">
        {users.map((u) => (
          <MemberCard key={u.id} u={u} n={n} team={team} now={now} />
        ))}
      </div>

      <div className="split even">
        <Heatmap users={users} team={team} now={now} onPick={setN} />
        <Feed users={users} team={team} now={now} />
      </div>
      <p className="muted small center">
        Want to update your own ticks? Go to <Link to="/my-work">My Work</Link>.
      </p>
    </div>
  );
}
