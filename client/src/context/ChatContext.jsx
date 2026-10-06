import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../lib/api.js';
import { getChatRead } from '../lib/chatRead.js';
import { currentSubscription, setAppBadge, showLocalNotification, syncPush } from '../lib/notify.js';
import { useAuth } from './AuthContext.jsx';

const ChatContext = createContext(null);
const POLL_MS = 15000;
const TOAST_MS = 7000;

const preview = (m) => (m.text ? m.text : m.file ? `📎 ${m.file}` : 'New message');

/**
 * Chat activity for the whole app: unread count (menu badge, tab title, app icon),
 * messages that mention me, and notifications for new messages (pop-up toast + browser notification).
 */
export function ChatProvider({ children }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [weeks, setWeeks] = useState([]);
  const [mentions, setMentions] = useState([]);
  const [latest, setLatest] = useState([]);
  const [toasts, setToasts] = useState([]);
  const [readTick, setReadTick] = useState(0);
  const seen = useRef(null); // ids already known, so only truly new messages notify
  const pathRef = useRef(pathname);
  pathRef.current = pathname;

  const dismissToast = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const notifyNew = useCallback(
    async (fresh) => {
      const onChat = pathRef.current === '/chat' && document.visibilityState === 'visible';
      if (onChat || !fresh.length) return;
      const items = fresh.slice(-3).map((m) => {
        const mentioned = m.mentionAll || m.mentionIds.includes(user.id);
        return { id: m.id, week: m.week, name: m.name, member: m.member, text: preview(m), mentioned };
      });
      if (document.visibilityState === 'visible') {
        setToasts((t) => [...t, ...items].slice(-3));
        for (const it of items) setTimeout(() => dismissToast(it.id), TOAST_MS);
      } else if (!(await currentSubscription())) {
        // Tab is in the background and this device has no push subscription: notify from the page.
        const last = items[items.length - 1];
        const title = fresh.length > 1 ? `${fresh.length} new messages · 498R Team` : `${last.name}${last.mentioned ? ' mentioned you' : ''} · W${last.week}`;
        showLocalNotification(title, last.text, '/chat', `chat-${last.id}`);
      }
    },
    [user, dismissToast],
  );

  const refresh = useCallback(async () => {
    if (!user) return;
    try {
      const d = await api('/chat/summary');
      setWeeks(d.weeks);
      setMentions(d.mentions || []);
      setLatest(d.latest || []);
      const list = d.latest || [];
      if (seen.current) {
        const fresh = list.filter((m) => !seen.current.has(m.id) && m.userId !== user.id);
        notifyNew(fresh);
      }
      seen.current = new Set(list.map((m) => m.id));
    } catch {}
  }, [user, notifyNew]);

  // Keeps checking while the tab is in the background too, so background notifications work.
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  useEffect(() => {
    if (!user) return;
    refreshRef.current();
    const id = setInterval(() => refreshRef.current(), POLL_MS);
    const onVisible = () => document.visibilityState === 'visible' && refreshRef.current();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    seen.current = null;
    setToasts([]);
    if (!user) {
      setWeeks([]);
      setMentions([]);
      setLatest([]);
      return;
    }
    syncPush(); // keep this device's push subscription linked to whoever is logged in
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onRead = () => setReadTick((t) => t + 1);
    window.addEventListener('chat:read', onRead);
    window.addEventListener('chat:posted', refresh);
    return () => {
      window.removeEventListener('chat:read', onRead);
      window.removeEventListener('chat:posted', refresh);
    };
  }, [refresh]);

  const value = useMemo(() => {
    void readTick;
    const read = getChatRead();
    const isNew = (week, at) => !read[week] || new Date(at) > new Date(read[week]);
    const unreadWeeks = new Set(weeks.filter((s) => s.lastBy !== user?.id && isNew(s.week, s.lastAt)).map((s) => s.week));
    const unreadMentions = mentions.filter((m) => isNew(m.week, m.createdAt));
    const unreadCount = latest.filter((m) => m.userId !== user?.id && isNew(m.week, m.createdAt)).length;
    return { weeks, mentions, latest, unreadWeeks, unreadMentions, unreadCount, toasts, dismissToast, refresh };
  }, [weeks, mentions, latest, readTick, user?.id, toasts, dismissToast, refresh]);

  // Unread count in the browser tab title and on the installed app icon.
  useEffect(() => {
    const n = value.unreadCount;
    document.title = n ? `(${n > 9 ? '9+' : n}) 498R Team` : '498R Team';
    setAppBadge(n);
  }, [value.unreadCount]);

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export const useChat = () => useContext(ChatContext);
