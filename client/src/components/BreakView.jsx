import { Link, useNavigate } from 'react-router-dom';
import { Check, CirclePause, ClipboardList, History, MessageSquareText, Presentation, Trophy } from 'lucide-react';
import { timeUntil } from '../../../shared/weeks.js';
import { breakInstructions } from '../lib/guidance.js';
import { useLocalState } from '../lib/hooks.js';
import { taskText, weekInfo } from '../lib/plan.js';
import { weekStats } from '../lib/progress.js';
import { fmtDeadline } from '../lib/time.js';
import { TUESDAY_UPDATE } from '../lib/guides.js';
import { Bar, Card, CardTitle, Html, Ring } from './ui.jsx';

function BigCountdown({ target, now, label }) {
  const t = timeUntil(target, now);
  return (
    <div className="break-cd">
      <small>{label}</small>
      <div className="break-units">
        {[
          [t.days, t.days === 1 ? 'day' : 'days'],
          [t.hours, 'hours'],
          [t.minutes, 'min'],
          [String(t.seconds).padStart(2, '0'), 'sec'],
        ].map(([v, l]) => (
          <div key={l}>
            <b>{v}</b>
            <span>{l}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Shown in My Work after a week closes and before the next one opens (24 hours),
 * and after the last week: report, faculty meeting, GitHub, and what is coming next.
 */
export default function BreakView({ user, cw, now, team }) {
  const navigate = useNavigate();
  const { users } = team;
  const n = cw.week;
  const finished = cw.status === 'finished';
  const week = weekInfo(n, team);
  const nextWeek = cw.next ? weekInfo(cw.next.week, team) : null;
  const stats = weekStats(user, n, team);
  const unfinished = stats.items.map((s, i) => ({ ...s, num: i + 1 })).filter((s) => !stats.doneMap[s.id]);
  const steps = breakInstructions(week, nextWeek);
  const [checked, setChecked] = useLocalState(`break-${user.id}-w${n}`, {});

  const reportTemplate = [
    `📋 Week ${n} report · ${user.name}`,
    `• What I did: `,
    `• My numbers: `,
    `• Problem + how I fixed it: `,
    `• Next week: ${nextWeek ? nextWeek.title : ''}`,
    `• Steps done: ${stats.done}/${stats.total}`,
  ].join('\n');

  return (
    <>
      <section className="break-hero">
        <div className="break-text">
          <span className="role-num">
            <CirclePause size={15} /> {finished ? 'All weeks are done' : `Week ${n} closed ${fmtDeadline(cw.end)}`}
          </span>
          <h2>{finished ? 'Time for the final presentation' : 'Report & faculty update time'}</h2>
          <p>
            {finished
              ? 'Finish the final checklist, rehearse twice with a timer, and keep the backup demo video ready.'
              : `No new tasks until Week ${cw.next.week} opens. Use this time to prepare your weekly report and update the faculty.`}
          </p>
        </div>
        {!finished && <BigCountdown target={cw.next.start} now={now} label={`Week ${cw.next.week} starts ${fmtDeadline(cw.next.start)}`} />}
      </section>

      <div className="mw-grid">
        <div className="mw-steps col-main">
          <Card>
            <CardTitle icon={ClipboardList} right={<span className="muted small">{Object.values(checked).filter(Boolean).length}/{steps.length}</span>}>
              {finished ? 'Before you present' : 'What to do now'}
            </CardTitle>
            <ol className="todo">
              {steps.map((s, i) => (
                <li key={s.title} className={checked[i] ? 'done' : ''}>
                  <button type="button" className="todo-check" aria-pressed={!!checked[i]} onClick={() => setChecked({ ...checked, [i]: !checked[i] })}>
                    <span className={`tick ${checked[i] ? 'on' : ''}`}>{checked[i] ? <Check size={15} strokeWidth={3} /> : i + 1}</span>
                  </button>
                  <div>
                    <b className="todo-title">{s.title}</b>
                    {s.html && <Html as="p" html={s.html} />}
                    {s.items?.length > 0 && (
                      <ul>
                        {s.items.map((h, j) => (
                          <Html as="li" key={j} html={h} />
                        ))}
                      </ul>
                    )}
                  </div>
                </li>
              ))}
            </ol>
            <p className="muted small">These ticks are only saved on this device.</p>
            {finished && (
              <Link to="/" className="btn btn-soft sm">
                <Presentation size={15} /> Open the final checklist on Home
              </Link>
            )}
          </Card>
        </div>

        <div className="mw-side col-side">
          <Card className="break-result">
            <CardTitle icon={Trophy}>Your Week {n} result</CardTitle>
            <div className="break-ring">
              <Ring pct={stats.pct} size={84} stroke={8} sub={`${stats.done}/${stats.total}`} />
              <p>{stats.pct === 100 ? 'Every task done. Great week!' : `${unfinished.length} task${unfinished.length > 1 ? 's' : ''} not finished.`}</p>
            </div>
            {unfinished.length > 0 && !finished && (
              <div className="carry-note">
                <History size={16} />
                <span>
                  {unfinished.length > 1 ? 'They move' : 'It moves'} to the top of your Week {cw.next.week} list when it opens:
                </span>
              </div>
            )}
            {unfinished.length > 0 && (
              <ul className="carry-list">
                {unfinished.map((s) => (
                  <li key={s.id}>
                    <span className="carried-tag">{s.kind === 'own' ? 'Own task' : `Step ${s.num}`}</span> {taskText(s)}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardTitle icon={MessageSquareText}>Share your report</CardTitle>
            <p className="muted small">Post a short Week {n} report in Weekly Chat. The template is filled in for you.</p>
            <button type="button" className="btn btn-primary sm" onClick={() => navigate('/chat', { state: { week: n, prefill: reportTemplate, tag: 'update' } })}>
              <MessageSquareText size={15} /> Write my report
            </button>
          </Card>

          <Card>
            <CardTitle icon={Trophy} right={<Link to="/progress" className="link small">Compare</Link>}>
              Team · Week {n}
            </CardTitle>
            {users.map((u) => {
              const s = weekStats(u, n, team);
              return (
                <div key={u.id} className={`mini-row ${u.id === user.id ? 'me' : ''}`}>
                  <span className={`dot-m c-${u.member}`} />
                  <span className="mini-name">{u.id === user.id ? 'You' : u.name}</span>
                  <Bar pct={s.pct} color={`var(--${u.member})`} />
                  <b>{s.pct}%</b>
                </div>
              );
            })}
          </Card>

          <Card>
            <CardTitle icon={Presentation}>Tuesday update format</CardTitle>
            <ul className="guide-list">
              {TUESDAY_UPDATE.steps.map((st) => (
                <li key={st.title}>
                  <b>{st.title}:</b> <Html html={st.html} />
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}
