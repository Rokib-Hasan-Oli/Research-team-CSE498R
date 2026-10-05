import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AtSign, CircleCheck, Hand, Reply, Send, ThumbsUp, Trash2, Users, X } from 'lucide-react';
import { currentWeek, WEEKS } from '../../../shared/weeks.js';
import { Avatar, shareOnWhatsApp, WhatsAppIcon } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useChat } from '../context/ChatContext.jsx';
import { useTeam } from '../context/TeamContext.jsx';
import { api } from '../lib/api.js';
import { markChatRead } from '../lib/chatRead.js';
import { usePolling } from '../lib/hooks.js';
import { siteUrl } from '../lib/text.js';
import { fmtDay, fmtTime } from '../lib/time.js';
import { getWeek, SHORT } from '../lib/workbook.js';

const TAGS = [
  { key: 'general', label: 'Chat' },
  { key: 'help', label: 'Need help' },
  { key: 'update', label: 'Update' },
  { key: 'standup', label: 'Stand-up' },
  { key: 'resource', label: 'Resource' },
];
const TAG_LABEL = Object.fromEntries(TAGS.map((t) => [t.key, t.label]));
const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'mentions', label: '@ Mentions me' },
  { key: 'help', label: 'Open questions' },
  { key: 'standup', label: 'Stand-ups' },
  { key: 'resource', label: 'Resources' },
];

const URL_RE = /(https?:\/\/[^\s<]+)/g;
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Message text with clickable links and highlighted @mentions. */
function MessageText({ m }) {
  const names = [...(m.mentions || []).flatMap((x) => [x.name, x.id]), 'all', 'everyone', 'team'].sort((a, b) => b.length - a.length);
  const mentionRe = new RegExp(`(@(?:${names.map(escapeRe).join('|')}))(?![\\p{L}\\p{N}_])`, 'giu');
  return m.text.split(URL_RE).map((part, i) =>
    i % 2 ? (
      <a key={i} href={part} target="_blank" rel="noopener noreferrer">
        {part}
      </a>
    ) : (
      <Fragment key={i}>
        {part.split(mentionRe).map((bit, j) => (j % 2 ? <span key={j} className="mention">{bit}</span> : bit))}
      </Fragment>
    ),
  );
}

const mentionsMe = (m, userId) => m.userId !== userId && (m.mentionAll || (m.mentions || []).some((x) => x.id === userId));

const isTouch = () => window.matchMedia?.('(pointer: coarse)').matches;

/** "@que" right before the caret → "que"; otherwise null. */
function mentionQuery(value, caret) {
  const m = value.slice(0, caret).match(/(?:^|\s)@([^\s@]{0,24})$/);
  return m ? m[1] : null;
}

export default function Chat() {
  const { user } = useAuth();
  const { users } = useTeam();
  const { unreadWeeks: unreadAll, refresh: refreshSummary } = useChat();
  const location = useLocation();
  const navigate = useNavigate();
  const cw = currentWeek();
  const [week, setWeek] = useState(location.state?.week || cw.week);
  const [messages, setMessages] = useState([]);
  const [loadedWeek, setLoadedWeek] = useState(null);
  const [filter, setFilter] = useState('all');
  const [text, setText] = useState(location.state?.prefill || '');
  const [tag, setTag] = useState(location.state?.tag || 'general');
  const [replyTo, setReplyTo] = useState(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [mq, setMq] = useState(null); // current "@query" while typing
  const [mqIndex, setMqIndex] = useState(0);
  const listRef = useRef(null);
  const stick = useRef(true);
  const inputRef = useRef(null);

  const byId = Object.fromEntries(users.map((u) => [u.id, u]));
  const nameOf = (id, fallback) => byId[id]?.name || fallback;

  const mentionOptions =
    mq === null
      ? []
      : [
          ...users
            .filter((u) => u.id !== user.id)
            .filter((u) => !mq || u.name.toLowerCase().includes(mq.toLowerCase()) || u.id.startsWith(mq.toLowerCase()))
            .map((u) => ({ key: u.id, label: u.name, sub: SHORT[u.member], member: u.member, insert: u.name })),
          ...('everyone'.startsWith(mq.toLowerCase()) || 'all'.startsWith(mq.toLowerCase())
            ? [{ key: '@all', label: 'everyone', sub: 'Whole team', insert: 'everyone' }]
            : []),
        ];

  const updateMentionQuery = (value, caret) => {
    const q = mentionQuery(value, caret);
    setMq(q);
    setMqIndex(0);
  };

  const pickMention = (opt) => {
    const el = inputRef.current;
    const caret = el?.selectionStart ?? text.length;
    const before = text.slice(0, caret).replace(/@([^\s@]{0,24})$/, `@${opt.insert} `);
    const next = before + text.slice(caret);
    setText(next);
    setMq(null);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(before.length, before.length);
    });
  };

  const insertAt = () => {
    const el = inputRef.current;
    const caret = el?.selectionStart ?? text.length;
    const pad = caret > 0 && !/\s$/.test(text.slice(0, caret)) ? ' @' : '@';
    const next = text.slice(0, caret) + pad + text.slice(caret);
    setText(next);
    setMq('');
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(caret + pad.length, caret + pad.length);
    });
  };

  // Coming from "Message @Name" or a report template: put the caret at the end.
  useEffect(() => {
    if (!location.state) return;
    if (location.state.prefill) {
      const el = inputRef.current;
      el?.focus();
      el?.setSelectionRange(el.value.length, el.value.length);
    }
    navigate('.', { replace: true, state: null });
  }, [location.state, navigate]);

  const load = async () => {
    try {
      const d = await api(`/chat?week=${week}`);
      setMessages(d.messages);
      setLoadedWeek(week);
      const last = d.messages[d.messages.length - 1];
      if (last) markChatRead(week, last.createdAt);
    } catch (e) {
      setError(e.message);
    }
  };
  usePolling(load, 4000, [week]);

  // The daily stand-up sheet posts from outside this page; show its message right away.
  const loadRef = useRef(load);
  loadRef.current = load;
  useEffect(() => {
    const onPosted = () => {
      stick.current = true;
      loadRef.current();
    };
    window.addEventListener('chat:posted', onPosted);
    return () => window.removeEventListener('chat:posted', onPosted);
  }, []);

  useEffect(() => {
    stick.current = true;
    setReplyTo(null);
  }, [week]);

  useLayoutEffect(() => {
    const el = listRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [messages, filter]);

  const onScroll = () => {
    const el = listRef.current;
    stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  const send = async (e) => {
    e?.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setError('');
    try {
      const d = await api('/chat', { method: 'POST', body: { week, text: body, tag, replyTo: replyTo?._id } });
      setMessages((m) => [...m, d.message]);
      markChatRead(week, d.message.createdAt);
      setText('');
      setTag('general');
      setReplyTo(null);
      setMq(null);
      stick.current = true;
      refreshSummary();
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  const patch = (id, change) => setMessages((list) => list.map((m) => (m._id === id ? { ...m, ...change } : m)));

  const like = async (m) => {
    try {
      const d = await api(`/chat/${m._id}/like`, { method: 'POST' });
      patch(m._id, { likes: d.likes });
    } catch (e) {
      setError(e.message);
    }
  };
  const resolve = async (m) => {
    try {
      const d = await api(`/chat/${m._id}/resolve`, { method: 'POST' });
      patch(m._id, { resolved: d.resolved, resolvedBy: d.resolved ? user.name : null });
    } catch (e) {
      setError(e.message);
    }
  };
  const remove = async (m) => {
    if (!window.confirm('Delete this message for everyone?')) return;
    try {
      await api(`/chat/${m._id}`, { method: 'DELETE' });
      setMessages((list) => list.filter((x) => x._id !== m._id));
    } catch (e) {
      setError(e.message);
    }
  };
  const share = (m) =>
    shareOnWhatsApp(`*${nameOf(m.userId, m.name)}* (498R · W${m.week}${m.tag !== 'general' ? ` · ${TAG_LABEL[m.tag]}` : ''}):\n${m.text}\n\n${siteUrl('/chat')}`);

  const shown = messages.filter((m) => {
    if (filter === 'all') return true;
    if (filter === 'mentions') return mentionsMe(m, user.id);
    if (filter === 'help') return m.tag === 'help' && !m.resolved;
    return m.tag === filter;
  });
  const openHelp = messages.filter((m) => m.tag === 'help' && !m.resolved).length;
  const myMentions = messages.filter((m) => mentionsMe(m, user.id)).length;
  const unreadWeeks = new Set([...unreadAll].filter((w) => w !== week));
  const myTask = getWeek(user.member, week)?.title;

  const onInputKey = (e) => {
    if (mentionOptions.length) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const d = e.key === 'ArrowDown' ? 1 : -1;
        setMqIndex((i) => (i + d + mentionOptions.length) % mentionOptions.length);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        pickMention(mentionOptions[mqIndex] || mentionOptions[0]);
        return;
      }
      if (e.key === 'Escape') {
        setMq(null);
        return;
      }
    }
    if (e.key === 'Enter' && !e.shiftKey && !isTouch()) {
      e.preventDefault();
      send();
    }
  };

  let lastDay = '';
  let prev = null;

  return (
    <div className="chat-page">
      <div className="chat-head">
        <div className="week-chips scroll">
          {WEEKS.map((w) => (
            <button key={w.week} type="button" className={`wchip ${w.week === week ? 'on' : ''} ${w.week === cw.week ? 'now' : ''}`} onClick={() => setWeek(w.week)}>
              W{w.week}
              {unreadWeeks.has(w.week) && <span className="dot" />}
            </button>
          ))}
        </div>
        <div className="filters">
          {FILTERS.map((f) => (
            <button key={f.key} type="button" className={`filter ${filter === f.key ? 'on' : ''}`} onClick={() => setFilter(f.key)}>
              {f.label}
              {f.key === 'help' && openHelp > 0 && <span className="count">{openHelp}</span>}
              {f.key === 'mentions' && myMentions > 0 && <span className="count at">{myMentions}</span>}
            </button>
          ))}
        </div>
      </div>

      <div className="chat-list" ref={listRef} onScroll={onScroll}>
        {loadedWeek === week && shown.length === 0 && (
          <div className="chat-empty">
            <Hand size={28} />
            <b>{filter === 'all' ? `No messages in Week ${week} yet` : 'Nothing here'}</b>
            <p className="muted small">Ask a question, share a link, or post your daily stand-up. Your task this week: {myTask}</p>
          </div>
        )}
        {shown.map((m) => {
          const day = fmtDay(m.createdAt);
          const showDay = day !== lastDay;
          lastDay = day;
          const grouped = !showDay && prev && prev.userId === m.userId && new Date(m.createdAt) - new Date(prev.createdAt) < 5 * 60000;
          prev = m;
          const mine = m.userId === user.id;
          const liked = m.likes?.includes(user.id);
          const author = nameOf(m.userId, m.name);
          const forMe = mentionsMe(m, user.id);
          return (
            <Fragment key={m._id}>
              {showDay && <div className="day-sep">{day}</div>}
              <div className={`msg ${mine ? 'mine' : ''} ${grouped && !forMe ? 'grouped' : ''}`}>
                {!mine && <div className="msg-avatar">{(!grouped || forMe) && <Avatar name={author} member={m.member} size={34} />}</div>}
                <div className="msg-body">
                  {(!grouped || forMe) && (
                    <div className="msg-meta">
                      {!mine && <b className={`c-${m.member}`}>{author}</b>}
                      <span className="muted">{SHORT[m.member]}</span>
                      <time className="muted">{fmtTime(m.createdAt)}</time>
                      {forMe && (
                        <span className="for-me">
                          <AtSign size={12} /> mentioned you
                        </span>
                      )}
                    </div>
                  )}
                  <div className={`bubble tag-${m.tag} ${m.resolved ? 'resolved' : ''} ${forMe ? 'mention-me' : ''}`}>
                    {m.tag !== 'general' && (
                      <span className={`msg-tag t-${m.tag}`}>
                        {m.tag === 'help' && m.resolved ? `Solved${m.resolvedBy ? ` by ${m.resolvedBy}` : ''}` : TAG_LABEL[m.tag]}
                      </span>
                    )}
                    {m.replyTo && (
                      <div className="quote">
                        <b>{nameOf(messages.find((x) => x._id === m.replyTo.id)?.userId, m.replyTo.name)}</b>
                        <span>{m.replyTo.text}</span>
                      </div>
                    )}
                    <p>
                      <MessageText m={m} />
                    </p>
                  </div>
                  <div className="msg-actions">
                    <button type="button" onClick={() => { setReplyTo(m); inputRef.current?.focus(); }} aria-label="Reply">
                      <Reply size={14} />
                    </button>
                    <button type="button" className={liked ? 'on' : ''} onClick={() => like(m)} aria-label="Helpful">
                      <ThumbsUp size={14} /> {m.likes?.length || ''}
                    </button>
                    {m.tag === 'help' && (
                      <button type="button" className={m.resolved ? 'on' : ''} onClick={() => resolve(m)} aria-label="Mark solved">
                        <CircleCheck size={14} /> {m.resolved ? 'Solved' : 'Mark solved'}
                      </button>
                    )}
                    <button type="button" onClick={() => share(m)} aria-label="Share on WhatsApp">
                      <WhatsAppIcon size={14} />
                    </button>
                    {mine && (
                      <button type="button" onClick={() => remove(m)} aria-label="Delete">
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </Fragment>
          );
        })}
      </div>

      <form className="composer" onSubmit={send}>
        {replyTo && (
          <div className="replying">
            <Reply size={14} />
            <span>
              Replying to <b>{nameOf(replyTo.userId, replyTo.name)}</b>: {replyTo.text.slice(0, 80)}
            </span>
            <button type="button" className="icon-btn sm" onClick={() => setReplyTo(null)} aria-label="Cancel reply">
              <X size={14} />
            </button>
          </div>
        )}
        <div className="tag-pick" role="radiogroup" aria-label="Message type">
          {TAGS.map((t) => (
            <button key={t.key} type="button" role="radio" aria-checked={tag === t.key} className={`tag-btn t-${t.key} ${tag === t.key ? 'on' : ''}`} onClick={() => setTag(t.key)}>
              {t.label}
            </button>
          ))}
        </div>
        {mentionOptions.length > 0 && (
          <ul className="mention-menu" role="listbox" aria-label="Mention a teammate">
            {mentionOptions.map((o, i) => (
              <li key={o.key} role="option" aria-selected={i === mqIndex}>
                <button
                  type="button"
                  className={i === mqIndex ? 'on' : ''}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    pickMention(o);
                  }}
                >
                  {o.member ? <Avatar name={o.label} member={o.member} size={28} /> : <span className="avatar ghost sm"><Users size={15} /></span>}
                  <b>{o.label}</b>
                  <span className="muted small">{o.sub}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="composer-row">
          <button type="button" className="at-btn" onClick={insertAt} aria-label="Mention a teammate">
            <AtSign size={19} />
          </button>
          <textarea
            ref={inputRef}
            rows={1}
            value={text}
            maxLength={2000}
            onChange={(e) => {
              setText(e.target.value);
              updateMentionQuery(e.target.value, e.target.selectionStart);
            }}
            onKeyDown={onInputKey}
            onClick={(e) => updateMentionQuery(e.target.value, e.target.selectionStart)}
            onBlur={() => setTimeout(() => setMq(null), 150)}
            placeholder={tag === 'help' ? 'Describe the problem… type @ to ask a teammate' : `Message Week ${week}… (type @ to mention)`}
          />
          <button className="send-btn" disabled={!text.trim() || sending} aria-label="Send">
            <Send size={18} />
          </button>
        </div>
        {error && <p className="form-error">{error}</p>}
      </form>
    </div>
  );
}
