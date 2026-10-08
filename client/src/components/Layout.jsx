import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AtSign, BookOpen, ChartColumnBig, House, ListChecks, LogIn, MessagesSquare, Moon, Plus, Sun, Timer, X } from 'lucide-react';
import { currentWeek, timeLeft, timeUntil } from '../../../shared/weeks.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useChat } from '../context/ChatContext.jsx';
import { useLocalState, useNow } from '../lib/hooks.js';
import { fmtDeadline, leftLabel } from '../lib/time.js';
import { useTeam } from '../context/TeamContext.jsx';
import { memberLabel, weekInfo } from '../lib/plan.js';
import DailyBrief from './DailyBrief.jsx';
import QuickUpdate from './QuickUpdate.jsx';
import WeekHealth, { WeekHealthStrip } from './WeekHealth.jsx';
import { Avatar } from './ui.jsx';

const NAV = [
  { to: '/', label: 'Home', icon: House, end: true },
  { to: '/my-work', label: 'My Work', icon: ListChecks },
  { to: '/progress', label: 'Progress', icon: ChartColumnBig },
  { to: '/chat', label: 'Weekly Chat', short: 'Chat', icon: MessagesSquare },
];

// The phone menu has room for 4 items + the stand-up button; the Research board is in the top bar there.
const BOARD_NAV = { to: '/board', label: 'Research board', icon: BookOpen };
const SIDE_NAV = [NAV[0], NAV[1], BOARD_NAV, NAV[2], NAV[3]];

const TITLES = {
  '/': 'Home',
  '/my-work': 'My Work',
  '/board': 'Research board',
  '/progress': 'Progress',
  '/chat': 'Weekly Chat',
  '/login': 'Log in',
  '/account': 'Account',
};

// Light by default. Only a theme the person picks with the toggle is remembered ('theme-choice').
function useTheme() {
  const [choice, setChoice] = useLocalState('theme-choice', null);
  const theme = choice === 'dark' ? 'dark' : 'light';
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#f4f5fb' : '#12163a');
  }, [theme]);
  return [theme, () => setChoice(theme === 'light' ? 'dark' : 'light')];
}

/** Unread count on the Weekly Chat menu item ("@" when someone mentioned you). */
function ChatBadge({ count, mentions }) {
  if (!count && !mentions) return null;
  const n = Math.max(count, mentions);
  const label = n > 9 ? '9+' : String(n);
  return (
    <i className={`count-badge ${mentions ? 'is-mention' : ''}`} aria-label={`${n} unread message${n === 1 ? '' : 's'}${mentions ? ', you were mentioned' : ''}`}>
      {mentions ? '@' : ''}
      {label}
    </i>
  );
}

/** Pop-ups for new chat messages while you are on another page. */
function Toasts() {
  const { toasts, dismissToast } = useChat();
  const navigate = useNavigate();
  if (!toasts.length) return null;
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.mentioned ? 'mention' : ''}`}>
          <button
            type="button"
            className="toast-main"
            onClick={() => {
              dismissToast(t.id);
              navigate('/chat', { state: { week: t.week } });
            }}
          >
            <Avatar name={t.name} member={t.member} size={34} />
            <span>
              <b>
                {t.mentioned && <AtSign size={13} />} {t.name} <small>W{t.week}</small>
              </b>
              <span className="toast-text">{t.text}</span>
            </span>
          </button>
          <button type="button" className="icon-btn sm" onClick={() => dismissToast(t.id)} aria-label="Close">
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}

export default function Layout() {
  const { user } = useAuth();
  const [theme, toggleTheme] = useTheme();
  const [quickOpen, setQuickOpen] = useState(false);
  const { unreadCount, unreadMentions } = useChat();
  const now = useNow(30000);
  const cw = currentWeek(now);
  const left = timeLeft(cw.week, now);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const team = useTeam();
  const phase = weekInfo(cw.week, team).title;
  const title = TITLES[pathname] || (pathname.startsWith('/plan') ? 'Original plan' : '498R Team');

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  const openQuick = () => (user ? setQuickOpen(true) : navigate('/login', { state: { from: pathname } }));
  const ThemeIcon = theme === 'light' ? Moon : Sun;

  return (
    <div className="app">
      <aside className="sidebar">
        <Link to="/" className="brand">
          <img src="/icon.svg" alt="" width="38" height="38" />
          <div>
            <b>498R Team</b>
            <small>Bangla LPR workbook</small>
          </div>
        </Link>

        <div className="side-label">Browse</div>
        <nav className="side-nav">
          {SIDE_NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end}>
              <Icon size={19} />
              <span>{label}</span>
              {to === '/chat' && <ChatBadge count={unreadCount} mentions={unreadMentions.length} />}
            </NavLink>
          ))}
        </nav>

        <button type="button" className="btn btn-pill" onClick={openQuick}>
          <Plus size={16} /> Daily stand-up
        </button>

        <div className="side-week">
          <div className="side-label">This week</div>
          <div className="side-week-card">
            <span className={`wk-badge ${cw.status === 'break' ? 'break' : ''}`}>{cw.status === 'break' ? '⏸' : `W${cw.week}`}</span>
            <div>
              <b>{cw.status === 'finished' ? 'Project finished' : cw.status === 'break' ? `Break after W${cw.week}` : phase}</b>
              <small>
                <Timer size={13} />{' '}
                {cw.status === 'break' || cw.status === 'not-started'
                  ? `W${cw.next.week} starts in ${leftLabel(timeUntil(cw.next.start, now)).replace(' left', '')}`
                  : leftLabel(left)}
              </small>
              <small className="muted">
                {cw.status === 'break' || cw.status === 'not-started' ? `Opens ${fmtDeadline(cw.next.start)}` : `Due ${fmtDeadline(cw.end)}`}
              </small>
            </div>
          </div>
        </div>

        <WeekHealth />

        <div className="side-bottom">
          {user ? (
            <Link to="/account" className="user-card">
              <Avatar name={user.name} member={user.member} size={38} />
              <div>
                <b>{user.name}</b>
                <small>{memberLabel(user.member)}</small>
              </div>
            </Link>
          ) : (
            <Link to="/login" className="user-card">
              <span className="avatar ghost">
                <LogIn size={18} />
              </span>
              <div>
                <b>Log in</b>
                <small>to tick your tasks and chat</small>
              </div>
            </Link>
          )}
          <button type="button" className="icon-btn" onClick={toggleTheme} aria-label="Switch light or dark theme">
            <ThemeIcon size={18} />
          </button>
        </div>
      </aside>

      <header className="topbar">
        <WeekHealthStrip />
        <Link to="/" className="brand mini" aria-label="Home">
          <img src="/icon.svg" alt="" width="32" height="32" />
        </Link>
        <h1>{title}</h1>
        <Link to="/board" className={`icon-btn ${pathname === '/board' ? 'on' : ''}`} aria-label="Research board">
          <BookOpen size={18} />
        </Link>
        <button type="button" className="icon-btn" onClick={toggleTheme} aria-label="Switch light or dark theme">
          <ThemeIcon size={18} />
        </button>
        {user ? (
          <Link to="/account" aria-label="Account">
            <Avatar name={user.name} member={user.member} size={34} />
          </Link>
        ) : (
          <Link to="/login" className="icon-btn" aria-label="Log in">
            <LogIn size={18} />
          </Link>
        )}
      </header>

      <main className="main">
        <Outlet />
      </main>

      <nav className="bottom-nav" aria-label="Main">
        {NAV.slice(0, 2).map(({ to, label, short, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end}>
            <Icon size={22} />
            <span>{short || label}</span>
          </NavLink>
        ))}
        <button type="button" className="fab" onClick={openQuick} aria-label="Daily stand-up">
          <Plus size={26} />
        </button>
        {NAV.slice(2).map(({ to, label, short, icon: Icon }) => (
          <NavLink key={to} to={to}>
            <span className="icon-wrap">
              <Icon size={22} />
              {to === '/chat' && <ChatBadge count={unreadCount} mentions={unreadMentions.length} />}
            </span>
            <span>{short || label}</span>
          </NavLink>
        ))}
      </nav>

      <QuickUpdate open={quickOpen} onClose={() => setQuickOpen(false)} />
      {user && <Toasts />}
      <DailyBrief />
    </div>
  );
}
