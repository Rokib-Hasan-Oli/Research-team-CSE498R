import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CalendarCheck, ChevronLeft, MessagesSquare, Sparkles, Users, X } from 'lucide-react';
import { currentWeek, TIMEZONE, timeLeft, timeUntil, weekElapsed } from '../../../shared/weeks.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useChat } from '../context/ChatContext.jsx';
import { useTeam } from '../context/TeamContext.jsx';
import { api } from '../lib/api.js';
import { todayRhythm } from '../lib/guidance.js';
import { taskText, weekInfo } from '../lib/plan.js';
import { carriedSteps, statusOf, weekStats } from '../lib/progress.js';
import { shorten } from '../lib/text.js';
import { fmtDeadline, leftLabel } from '../lib/time.js';
import { Avatar, Bar, Ring } from './ui.jsx';

const dayKey = (t = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(t);
const dayLabel = (t = Date.now()) => new Intl.DateTimeFormat('en-GB', { timeZone: TIMEZONE, weekday: 'long', day: 'numeric', month: 'long' }).format(t);
const hourNow = () => Number(new Intl.DateTimeFormat('en-GB', { timeZone: TIMEZONE, hour: 'numeric', hourCycle: 'h23' }).format(Date.now()));
const greeting = () => (hourNow() < 12 ? 'Good morning' : hourNow() < 17 ? 'Good afternoon' : 'Good evening');
const localKey = (id) => `brief-seen-${id}`;

/**
 * Once a day, the first time a member opens the site, a short 3-step summary of what to do.
 * Shown again the next day (Bangladesh date). The date is saved on the server, so other devices skip it too.
 */
export default function DailyBrief() {
  const { user, setSession } = useAuth();
  const team = useTeam();
  const { unreadCount, unreadMentions } = useChat();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [step, setStep] = useState(0);
  const [closed, setClosed] = useState(false);
  const today = dayKey();

  let seenLocally = false;
  try {
    seenLocally = user ? localStorage.getItem(localKey(user.id)) === today : false;
  } catch {}
  const show = !!user && team.loaded && !closed && pathname !== '/login' && user.briefSeen !== today && !seenLocally;

  useEffect(() => {
    if (!show) return;
    const onKey = (e) => e.key === 'Escape' && finish();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  if (!show) return null;

  const now = Date.now();
  const cw = currentWeek(now);
  const between = cw.status === 'break' || cw.status === 'not-started';
  const n = between ? cw.next.week : cw.week;
  const week = weekInfo(n, team);
  const stats = weekStats(user, n, team);
  const carried = between ? [] : carriedSteps(user, n, team, now);
  const next = [...carried, ...stats.items.filter((i) => !stats.doneMap[i.id])].slice(0, 3);
  const firstName = user.name.split(' ')[0];
  const board = team.board;
  const myPapers = board.papers.filter((p) => p.userId === user.id && p.week === n).length;
  const perMember = board.perMember || 2;
  const chosen = board.datasets.find((d) => (d.chosenWeeks || []).includes(n));
  const voted = board.datasets.some((d) => d.votes?.[n]?.includes(user.id));
  const t = between ? timeUntil(cw.next.start, now) : timeLeft(n, now);
  const lifePct = between ? 100 : Math.max(0, 100 - weekElapsed(n, now) * 100);
  const mates = team.users.filter((u) => u.id !== user.id);

  function finish(goTo) {
    setClosed(true);
    try {
      localStorage.setItem(localKey(user.id), today);
    } catch {}
    setSession(null, { ...user, briefSeen: today });
    api('/auth/brief-seen', { method: 'POST', body: { date: today } }).catch(() => {});
    if (goTo) navigate(goTo);
  }

  const steps = [
    {
      icon: Sparkles,
      eyebrow: dayLabel(now),
      title: `${greeting()}, ${firstName}! Here is your day.`,
      body: (
        <>
          <p className="brief-lead">{between ? `Break day: Week ${n} opens ${fmtDeadline(cw.next.start)}. Get your weekly report and slide ready.` : todayRhythm(now, { ...week, endAt: week.endAt })}</p>
          {next.length > 0 && (
            <>
              <div className="label">{between ? `First tasks of Week ${n}` : 'Your next tasks'}</div>
              <ul className="brief-tasks">
                {next.map((item) => (
                  <li key={item.id}>
                    {item.week !== n && <span className="carried-tag">W{item.week}</span>}
                    {shorten(taskText(item), 110)}
                  </li>
                ))}
              </ul>
            </>
          )}
          {next.length === 0 && <p className="ok-text">All your tasks for Week {n} are done. 🎉</p>}
        </>
      ),
    },
    {
      icon: CalendarCheck,
      eyebrow: `Week ${n} · ${week.title}`,
      title: between ? `Week ${n} starts in ${leftLabel(t).replace(' left', '')}` : `${t.days} day${t.days === 1 ? '' : 's'} left this week`,
      body: (
        <>
          <div className="brief-week">
            <Ring pct={stats.pct} size={78} stroke={8} sub={`${stats.done}/${stats.total}`} />
            <div className="brief-week-info">
              <b>
                {stats.done} of {stats.total} tasks done
              </b>
              <span className="muted small">Due {fmtDeadline(week.endAt)}</span>
              <Bar pct={lifePct} color={lifePct > 50 ? 'var(--ok)' : lifePct > 20 ? 'var(--warn)' : 'var(--danger)'} />
            </div>
          </div>
          {carried.length > 0 && <p className="brief-alert">{carried.length} unfinished task{carried.length > 1 ? 's' : ''} from earlier weeks. Do them first.</p>}
          {n <= 4 && (
            <ul className="brief-checks">
              <li className={chosen ? 'ok' : voted ? '' : 'todo'}>{chosen ? `Dataset chosen: ${chosen.name}` : voted ? 'You voted for a dataset (not chosen yet)' : 'Vote for this week’s dataset'}</li>
              <li className={myPapers >= perMember ? 'ok' : 'todo'}>
                Your papers for Week {n}: {myPapers}/{perMember}
              </li>
            </ul>
          )}
        </>
      ),
    },
    {
      icon: Users,
      eyebrow: 'Your team',
      title: unreadCount ? `${unreadCount} new message${unreadCount === 1 ? '' : 's'} in Weekly Chat` : 'How the team is doing',
      body: (
        <>
          {unreadMentions.length > 0 && (
            <p className="brief-alert">
              {unreadMentions[0].name} mentioned you: “{shorten(unreadMentions[0].text, 80)}”
            </p>
          )}
          <ul className="brief-team">
            {mates.map((u) => {
              const s = weekStats(u, n, team);
              const st = statusOf(s, n, now);
              return (
                <li key={u.id}>
                  <Avatar name={u.name} member={u.member} size={28} />
                  <span className="bt-name">{u.name}</span>
                  <Bar pct={s.pct} color={`var(--${u.member})`} />
                  <span className={`chip st-${st.key}`}>{st.label}</span>
                </li>
              );
            })}
          </ul>
        </>
      ),
    },
  ];

  const s = steps[step];
  const Icon = s.icon;
  const last = step === steps.length - 1;

  return (
    <div className="brief-backdrop" role="dialog" aria-modal="true" aria-label="Your daily summary">
      <div className="brief-card">
        <button type="button" className="icon-btn sm brief-close" onClick={() => finish()} aria-label="Close">
          <X size={18} />
        </button>
        <span className="brief-icon">
          <Icon size={22} />
        </span>
        <small className="brief-eyebrow">{s.eyebrow}</small>
        <h2>{s.title}</h2>
        <div className="brief-body">{s.body}</div>
        <div className="brief-actions">
          {step > 0 && (
            <button type="button" className="btn btn-soft" onClick={() => setStep(step - 1)} aria-label="Back">
              <ChevronLeft size={18} />
            </button>
          )}
          {last ? (
            <>
              <button type="button" className="btn btn-primary brief-next" onClick={() => finish('/my-work')}>
                Open My Work
              </button>
              {unreadCount > 0 && (
                <button type="button" className="btn btn-soft" onClick={() => finish('/chat')}>
                  <MessagesSquare size={16} /> Chat
                </button>
              )}
            </>
          ) : (
            <button type="button" className="btn btn-primary brief-next" onClick={() => setStep(step + 1)}>
              Next
            </button>
          )}
        </div>
        {!last && (
          <button type="button" className="link brief-skip" onClick={() => finish()}>
            Skip
          </button>
        )}
        <div className="brief-foot">
          <span>Your daily summary · shown once a day</span>
          <span className="brief-dots">
            {steps.map((_, i) => (
              <i key={i} className={i === step ? 'on' : ''} />
            ))}
          </span>
          <span>
            Step {step + 1} of {steps.length}
          </span>
        </div>
      </div>
    </div>
  );
}
