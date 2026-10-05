import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api.js';
import { getChatRead } from '../lib/chatRead.js';
import { usePolling } from '../lib/hooks.js';
import { useAuth } from './AuthContext.jsx';

const ChatContext = createContext(null);

/** Per-week chat activity and messages that mention me, refreshed every 20 s. */
export function ChatProvider({ children }) {
  const { user } = useAuth();
  const [weeks, setWeeks] = useState([]);
  const [mentions, setMentions] = useState([]);
  const [readTick, setReadTick] = useState(0);

  const refresh = useCallback(async () => {
    if (!user) return;
    try {
      const d = await api('/chat/summary');
      setWeeks(d.weeks);
      setMentions(d.mentions || []);
    } catch {}
  }, [user]);

  usePolling(refresh, 20000, [user?.id]);

  useEffect(() => {
    if (!user) {
      setWeeks([]);
      setMentions([]);
    }
  }, [user]);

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
    return { weeks, mentions, unreadWeeks, unreadMentions, refresh };
  }, [weeks, mentions, readTick, user?.id, refresh]);

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export const useChat = () => useContext(ChatContext);
