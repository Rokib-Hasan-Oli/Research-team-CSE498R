import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AtSign,
  CircleCheck,
  Download,
  FileText,
  Hand,
  HardDrive,
  Paperclip,
  Pin,
  PinOff,
  Reply,
  Send,
  ThumbsUp,
  Trash2,
  TriangleAlert,
  Users,
  X,
} from 'lucide-react';
import { currentWeek, WEEKS } from '../../../shared/weeks.js';
import { NotifyPrompt } from '../components/NotifySettings.jsx';
import { Avatar, shareOnWhatsApp, WhatsAppIcon } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useChat } from '../context/ChatContext.jsx';
import { useTeam } from '../context/TeamContext.jsx';
import { api } from '../lib/api.js';
import { markChatRead } from '../lib/chatRead.js';
import { downloadAttachment, fileUrl, fmtBytes, isInlineImage, MAX_FILE_BYTES, uploadFile } from '../lib/files.js';
import { usePolling } from '../lib/hooks.js';
import { siteUrl } from '../lib/text.js';
import { fmtDay, fmtTime } from '../lib/time.js';
import { memberTag } from '../lib/plan.js';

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
  { key: 'pinned', label: '📌 Pinned' },
  { key: 'mentions', label: '@ Mentions me' },
  { key: 'files', label: 'Files' },
  { key: 'help', label: 'Open questions' },
  { key: 'standup', label: 'Stand-ups' },
  { key: 'resource', label: 'Resources' },
];
const PAGE = 150;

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

/** A file in a message: images show inline, other files get a download button. */
function Attachment({ att }) {
  const inline = isInlineImage(att);
  const [url, setUrl] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (!inline) return;
    let alive = true;
    fileUrl(att)
      .then((u) => alive && setUrl(u))
      .catch((e) => alive && setErr(e.message));
    return () => {
      alive = false;
    };
  }, [att.id, inline]); // eslint-disable-line react-hooks/exhaustive-deps

  const download = async () => {
    setBusy(true);
    setErr('');
    try {
      await downloadAttachment(att);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (inline && url) {
    return (
      <div className="att-img">
        <a href={url} target="_blank" rel="noopener noreferrer" title="Open full size">
          <img src={url} alt={att.name} />
        </a>
        <button type="button" className="att-dl" onClick={download} aria-label={`Download ${att.name}`}>
          <Download size={14} />
        </button>
      </div>
    );
  }
  return (
    <div className="att-file">
      <span className="att-icon">
        <FileText size={20} />
      </span>
      <span className="att-name">
        <b>{att.name}</b>
        <small>{inline && !err ? 'Loading preview…' : fmtBytes(att.size)}</small>
      </span>
      <button type="button" className="att-dl-btn" onClick={download} disabled={busy} aria-label={`Download ${att.name}`}>
        {busy ? <span className="spinner sm" /> : <Download size={16} />}
      </button>
      {err && <small className="form-error">{err}</small>}
    </div>
  );
}

const mentionsMe = (m, userId) => m.userId !== userId && (m.mentionAll || (m.mentions || []).some((x) => x.id === userId));

const isTouch = () => window.matchMedia?.('(pointer: coarse)').matches;

/** "@que" right before the caret → "que"; otherwise null. */
function mentionQuery(value, caret) {
  const m = value.slice(0, caret).match(/(?:^|\s)@([^\s@]{0,24})$/);
  return m ? m[1] : null;
}

function mergeById(...lists) {
  const map = new Map();
  for (const list of lists) for (const m of list) map.set(m._id, m);
  return [...map.values()].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
}

const mb = (n) => `${(n / 1024 / 1024).toFixed(n < 10 * 1024 * 1024 ? 1 : 0)} MB`;

export default function Chat() {
  const { user } = useAuth();
  const { users } = useTeam();
  const { unreadWeeks: unreadAll, refresh: refreshSummary } = useChat();
  const location = useLocation();
  const navigate = useNavigate();
  const cw = currentWeek();
  // 'all' shows every week in one timeline; a number filters to that week.
  const [view, setView] = useState(location.state?.week || 'all');
  const [latest, setLatest] = useState([]);
  const [older, setOlder] = useState([]);
  const [pinnedList, setPinnedList] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [loadedView, setLoadedView] = useState(null);
  const [filter, setFilter] = useState('all');
  const [text, setText] = useState(location.state?.prefill || '');
  const [tag, setTag] = useState(location.state?.tag || 'general');
  const [postWeek, setPostWeek] = useState(location.state?.week || cw.week);
  const [replyTo, setReplyTo] = useState(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [mq, setMq] = useState(null); // current "@query" while typing
  const [mqIndex, setMqIndex] = useState(0);
  const [upload, setUpload] = useState(null); // { name, size, progress, file?, error? }
  const [storage, setStorage] = useState(null);
  const listRef = useRef(null);
  const stick = useRef(true);
  const inputRef = useRef(null);
  const fileRef = useRef(null);
  const keepScroll = useRef(null);

  const isLeader = !!user.isLeader;
  const byId = Object.fromEntries(users.map((u) => [u.id, u]));
  const nameOf = (id, fallback) => byId[id]?.name || fallback;
  const weekQuery = view === 'all' ? '' : `week=${view}&`;

  const mentionOptions =
    mq === null
      ? []
      : [
          ...users
            .filter((u) => u.id !== user.id)
            .filter((u) => !mq || u.name.toLowerCase().includes(mq.toLowerCase()) || u.id.startsWith(mq.toLowerCase()))
            .map((u) => ({ key: u.id, label: u.name, sub: memberTag(u.member), member: u.member, insert: u.name })),
          ...('everyone'.startsWith(mq.toLowerCase()) || 'all'.startsWith(mq.toLowerCase())
            ? [{ key: '@all', label: 'everyone', sub: 'Whole team', insert: 'everyone' }]
            : []),
        ];

  const updateMentionQuery = (value, caret) => {
    setMq(mentionQuery(value, caret));
    setMqIndex(0);
  };

  const pickMention = (opt) => {
    const el = inputRef.current;
    const caret = el?.selectionStart ?? text.length;
    const before = text.slice(0, caret).replace(/@([^\s@]{0,24})$/, `@${opt.insert} `);
    setText(before + text.slice(caret));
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
    setText(text.slice(0, caret) + pad + text.slice(caret));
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

  const markRead = (list) => {
    const newest = {};
    for (const m of list) if (!newest[m.week] || new Date(m.createdAt) > new Date(newest[m.week])) newest[m.week] = m.createdAt;
    for (const [w, at] of Object.entries(newest)) markChatRead(Number(w), at);
  };

  const load = async () => {
    try {
      const d = await api(`/chat?${weekQuery}limit=${PAGE}`);
      setLatest(d.messages);
      if (loadedView !== view) setHasMore(d.messages.length >= PAGE);
      setLoadedView(view);
      markRead(d.messages);
    } catch (e) {
      setError(e.message);
    }
  };
  usePolling(load, 4000, [view]);

  const loadPinned = () =>
    api('/chat?pinned=1&limit=200')
      .then((d) => setPinnedList(d.messages))
      .catch(() => {});
  usePolling(loadPinned, 20000);

  const loadStorage = () =>
    api('/chat/storage')
      .then(setStorage)
      .catch(() => {});
  usePolling(loadStorage, 60000);

  const loadOlder = async () => {
    const all = mergeById(older, latest);
    if (!all.length) return;
    setLoadingOlder(true);
    try {
      const d = await api(`/chat?${weekQuery}limit=${PAGE}&before=${encodeURIComponent(new Date(all[0].createdAt).toISOString())}`);
      const el = listRef.current;
      keepScroll.current = el ? el.scrollHeight - el.scrollTop : null;
      stick.current = false;
      setOlder((o) => mergeById(d.messages, o));
      setHasMore(d.messages.length >= PAGE);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoadingOlder(false);
    }
  };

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
    setOlder([]);
    setReplyTo(null);
    setPostWeek(view === 'all' ? cw.week : view);
  }, [view]); // eslint-disable-line react-hooks/exhaustive-deps

  const messages = mergeById(older, latest);

  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    if (keepScroll.current != null) {
      el.scrollTop = el.scrollHeight - keepScroll.current;
      keepScroll.current = null;
    } else if (stick.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [latest, older, filter, pinnedList]);

  const onScroll = () => {
    const el = listRef.current;
    stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  // ---------- attachments ----------
  const pickFile = async (file) => {
    if (!file) return;
    setError('');
    if (file.size > MAX_FILE_BYTES) {
      setError(`“${file.name}” is ${fmtBytes(file.size)}. Files can be at most 15 MB.`);
      return;
    }
    setUpload({ name: file.name, size: file.size, progress: 0 });
    try {
      const done = await uploadFile(file, (p) => setUpload((u) => u && { ...u, progress: p }));
      setUpload((u) => u && { ...u, progress: 1, file: done });
    } catch (e) {
      setUpload(null);
      setError(e.message);
    }
  };

  const send = async (e) => {
    e?.preventDefault();
    const body = text.trim();
    const attachment = upload?.file?.id;
    if ((!body && !attachment) || sending || (upload && !upload.file)) return;
    setSending(true);
    setError('');
    try {
      const d = await api('/chat', { method: 'POST', body: { week: postWeek, text: body, tag, replyTo: replyTo?._id, attachment } });
      setLatest((m) => [...m, d.message]);
      markChatRead(d.message.week, d.message.createdAt);
      setText('');
      setTag('general');
      setReplyTo(null);
      setUpload(null);
      setMq(null);
      stick.current = true;
      refreshSummary();
      if (attachment) loadStorage();
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  const patch = (id, change) => {
    const fn = (list) => list.map((m) => (m._id === id ? { ...m, ...change } : m));
    setLatest(fn);
    setOlder(fn);
    setPinnedList(fn);
  };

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
  const togglePin = async (m) => {
    try {
      const d = await api(`/chat/${m._id}/pin`, { method: 'POST' });
      patch(m._id, { pinned: d.pinned, pinnedBy: d.pinnedBy });
      loadPinned();
      loadStorage();
    } catch (e) {
      setError(e.message);
    }
  };
  const remove = async (m) => {
    const question = m.pinned
      ? `This message is pinned by ${m.pinnedBy?.name || 'a teammate'}.\nDelete it anyway? It will be gone for everyone.`
      : 'Delete this message for everyone?';
    if (!window.confirm(question)) return;
    try {
      await api(`/chat/${m._id}${m.pinned ? '?confirm=pinned' : ''}`, { method: 'DELETE' });
      const fn = (list) => list.filter((x) => x._id !== m._id);
      setLatest(fn);
      setOlder(fn);
      setPinnedList(fn);
      loadStorage();
    } catch (e) {
      setError(e.message);
    }
  };
  const cleanupPinned = async () => {
    const ok = window.confirm(
      'Chat storage is over the limit and only pinned messages are left to remove.\n\n' +
        'Delete the OLDEST pinned messages (and their files) until storage is back under the limit?\n' +
        'Messages from the last 24 hours are kept. This cannot be undone.',
    );
    if (!ok) return;
    try {
      const d = await api('/chat/cleanup', { method: 'POST', body: { includePinned: true } });
      setStorage(d.status);
      loadPinned();
      load();
      window.alert(`Removed ${d.deletedPinned} pinned and ${d.deleted} other old messages.`);
    } catch (e) {
      setError(e.message);
    }
  };
  const share = (m) =>
    shareOnWhatsApp(
      `*${nameOf(m.userId, m.name)}* (498R · W${m.week}${m.tag !== 'general' ? ` · ${TAG_LABEL[m.tag]}` : ''}):\n${m.text}` +
        `${m.attachment ? `\n📎 ${m.attachment.name}` : ''}\n\n${siteUrl('/chat')}`,
    );

  const inView = (m) => view === 'all' || m.week === view;
  const pinnedInView = pinnedList.filter(inView);
  const source = filter === 'pinned' ? pinnedInView : messages;
  const shown = source.filter((m) => {
    if (filter === 'all' || filter === 'pinned') return true;
    if (filter === 'mentions') return mentionsMe(m, user.id);
    if (filter === 'files') return !!m.attachment;
    if (filter === 'help') return m.tag === 'help' && !m.resolved;
    return m.tag === filter;
  });
  const openHelp = messages.filter((m) => m.tag === 'help' && !m.resolved).length;
  const myMentions = messages.filter((m) => mentionsMe(m, user.id)).length;
  const unreadWeeks = new Set([...unreadAll].filter((w) => view === 'all' || w !== view));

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
  const canSend = (text.trim() || upload?.file) && !sending && !(upload && !upload.file);

  return (
    <div className="chat-page">
      <div className="chat-head">
        <div className="week-chips scroll" aria-label="Show weeks">
          <button type="button" className={`wchip ${view === 'all' ? 'on' : ''}`} onClick={() => setView('all')}>
            All weeks
            {view !== 'all' && unreadWeeks.size > 0 && <span className="dot" />}
          </button>
          {WEEKS.map((w) => (
            <button key={w.week} type="button" className={`wchip ${w.week === view ? 'on' : ''} ${w.week === cw.week ? 'now' : ''}`} onClick={() => setView(w.week)}>
              W{w.week}
              {view !== 'all' && unreadWeeks.has(w.week) && <span className="dot" />}
            </button>
          ))}
        </div>
        <div className="filters">
          {FILTERS.map((f) => (
            <button key={f.key} type="button" className={`filter ${filter === f.key ? 'on' : ''}`} onClick={() => setFilter(f.key)}>
              {f.label}
              {f.key === 'pinned' && pinnedInView.length > 0 && <span className="count pin">{pinnedInView.length}</span>}
              {f.key === 'help' && openHelp > 0 && <span className="count">{openHelp}</span>}
              {f.key === 'mentions' && myMentions > 0 && <span className="count at">{myMentions}</span>}
            </button>
          ))}
        </div>
        <NotifyPrompt />
        {storage?.needsReview && (
          <div className="storage-alert">
            <TriangleAlert size={17} />
            {isLeader ? (
              <div>
                <b>Chat storage is full: {mb(storage.usedBytes)} of {mb(storage.limitBytes)}.</b>
                <span>
                  Old unpinned messages are removed automatically (messages from the last 24 hours are kept). {storage.pinnedCount} pinned message
                  {storage.pinnedCount === 1 ? ' uses' : 's use'} {mb(storage.pinnedBytes)}, and pinned messages are only deleted if you say so.
                </span>
                <div className="row-btns">
                  <button type="button" className="btn btn-soft sm" onClick={() => setFilter('pinned')}>
                    <Pin size={14} /> Review pinned
                  </button>
                  <button type="button" className="btn btn-danger sm" onClick={cleanupPinned}>
                    <Trash2 size={14} /> Delete oldest pinned…
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <b>Chat storage is full.</b>
                <span>The team leader has been asked to review pinned messages. Uploads may be blocked until then.</span>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="chat-list" ref={listRef} onScroll={onScroll}>
        {filter !== 'pinned' && hasMore && (
          <button type="button" className="load-older" onClick={loadOlder} disabled={loadingOlder}>
            {loadingOlder ? 'Loading…' : 'Load older messages'}
          </button>
        )}
        {loadedView === view && shown.length === 0 && (
          <div className="chat-empty">
            <Hand size={28} />
            <b>{filter === 'pinned' ? 'No pinned messages' : filter === 'all' ? (view === 'all' ? 'No messages yet' : `No messages in Week ${view} yet`) : 'Nothing here'}</b>
            <p className="muted small">
              {filter === 'pinned'
                ? 'Pin important messages (links, decisions, results) so they are easy to find and never removed automatically.'
                : 'Ask a question, share a link or a file, or post your daily stand-up.'}
            </p>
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
          const showMeta = !grouped || forMe || m.pinned;
          const canUnpin = m.pinnedBy?.id === user.id || mine || isLeader;
          const canDelete = m.pinned ? isLeader : mine || isLeader;
          return (
            <Fragment key={m._id}>
              {showDay && <div className="day-sep">{day}</div>}
              <div className={`msg ${mine ? 'mine' : ''} ${showMeta ? '' : 'grouped'}`}>
                {!mine && <div className="msg-avatar">{showMeta && <Avatar name={author} member={m.member} size={34} />}</div>}
                <div className="msg-body">
                  {showMeta && (
                    <div className="msg-meta">
                      {!mine && <b className={`c-${m.member}`}>{author}</b>}
                      <span className="muted">{memberTag(m.member)}</span>
                      {view === 'all' && <span className="wk-tag">W{m.week}</span>}
                      <time className="muted">{fmtTime(m.createdAt)}</time>
                      {m.pinned && (
                        <span className="pinned-tag" title={`Pinned by ${m.pinnedBy?.name || ''}`}>
                          <Pin size={12} /> Pinned
                        </span>
                      )}
                      {forMe && (
                        <span className="for-me">
                          <AtSign size={12} /> mentioned you
                        </span>
                      )}
                    </div>
                  )}
                  <div className={`bubble tag-${m.tag} ${m.resolved ? 'resolved' : ''} ${forMe ? 'mention-me' : ''} ${m.pinned ? 'is-pinned' : ''}`}>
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
                    {m.attachment && <Attachment att={m.attachment} />}
                    {m.text && (
                      <p>
                        <MessageText m={m} />
                      </p>
                    )}
                  </div>
                  <div className="msg-actions">
                    <button
                      type="button"
                      onClick={() => {
                        setReplyTo(m);
                        setPostWeek(m.week);
                        inputRef.current?.focus();
                      }}
                      aria-label="Reply"
                    >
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
                    {!m.pinned ? (
                      <button type="button" onClick={() => togglePin(m)} aria-label="Pin message" title="Pin: keep it at hand and never auto-delete it">
                        <Pin size={14} />
                      </button>
                    ) : (
                      canUnpin && (
                        <button type="button" className="on" onClick={() => togglePin(m)} aria-label="Unpin message" title="Unpin">
                          <PinOff size={14} />
                        </button>
                      )
                    )}
                    <button type="button" onClick={() => share(m)} aria-label="Share on WhatsApp">
                      <WhatsAppIcon size={14} />
                    </button>
                    {canDelete && (
                      <button type="button" onClick={() => remove(m)} aria-label="Delete" title={m.pinned ? 'Delete pinned message (team leader)' : 'Delete'}>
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
              Replying to <b>{nameOf(replyTo.userId, replyTo.name)}</b>: {(replyTo.text || replyTo.attachment?.name || '').slice(0, 80)}
            </span>
            <button type="button" className="icon-btn sm" onClick={() => setReplyTo(null)} aria-label="Cancel reply">
              <X size={14} />
            </button>
          </div>
        )}
        {upload && (
          <div className="attach-chip">
            <Paperclip size={15} />
            <span className="attach-name">
              <b>{upload.name}</b>
              <small>
                {fmtBytes(upload.size)} · {upload.file ? 'ready to send' : `uploading ${Math.round(upload.progress * 100)}%`}
              </small>
              {!upload.file && (
                <span className="upload-bar">
                  <i style={{ width: `${Math.max(4, upload.progress * 100)}%` }} />
                </span>
              )}
            </span>
            <button type="button" className="icon-btn sm" onClick={() => setUpload(null)} aria-label="Remove file">
              <X size={14} />
            </button>
          </div>
        )}
        <div className="composer-top">
          <div className="tag-pick" role="radiogroup" aria-label="Message type">
            {TAGS.map((t) => (
              <button key={t.key} type="button" role="radio" aria-checked={tag === t.key} className={`tag-btn t-${t.key} ${tag === t.key ? 'on' : ''}`} onClick={() => setTag(t.key)}>
                {t.label}
              </button>
            ))}
          </div>
          <label className="post-week" title="Which week this message belongs to">
            to
            <select value={postWeek} onChange={(e) => setPostWeek(Number(e.target.value))}>
              {WEEKS.map((w) => (
                <option key={w.week} value={w.week}>
                  W{w.week}
                </option>
              ))}
            </select>
          </label>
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
          <button type="button" className="at-btn" onClick={() => fileRef.current?.click()} aria-label="Attach a file (max 15 MB)" title="Attach a file (max 15 MB)" disabled={!!upload && !upload.file}>
            <Paperclip size={19} />
          </button>
          <input
            ref={fileRef}
            type="file"
            hidden
            onChange={(e) => {
              pickFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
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
            onPaste={(e) => {
              const f = [...(e.clipboardData?.files || [])][0];
              if (f) {
                e.preventDefault();
                pickFile(f);
              }
            }}
            placeholder={tag === 'help' ? 'Describe the problem… type @ to ask a teammate' : `Message Week ${postWeek}… (@ to mention)`}
          />
          <button className="send-btn" disabled={!canSend} aria-label="Send">
            <Send size={18} />
          </button>
        </div>
        <div className="composer-foot">
          {error ? <p className="form-error">{error}</p> : <span />}
          {storage && (
            <span className="storage-use" title="Chat history storage. Old unpinned messages are removed automatically above the limit.">
              <HardDrive size={12} /> {mb(storage.usedBytes)} / {mb(storage.limitBytes)}
            </span>
          )}
        </div>
      </form>
    </div>
  );
}
