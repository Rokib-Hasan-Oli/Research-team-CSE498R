import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Send } from 'lucide-react';
import { currentWeek } from '../../../shared/weeks.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useTeam } from '../context/TeamContext.jsx';
import { api } from '../lib/api.js';
import { weekStats } from '../lib/progress.js';
import { plain, shorten, siteUrl } from '../lib/text.js';
import { getWeek } from '../lib/workbook.js';
import { Sheet, shareOnWhatsApp, WhatsAppIcon } from './ui.jsx';

const DAY = 24 * 60 * 60 * 1000;

export function standupText({ done, next, blocked }) {
  return [`✅ Done: ${done.trim() || '-'}`, `➡️ Next: ${next.trim() || '-'}`, `⛔ Blocked: ${blocked.trim() || 'No'}`].join('\n');
}

/** Daily "Done / Next / Blocked" message, the team's daily rule from the workbook. */
export default function QuickUpdate({ open, onClose }) {
  const { user } = useAuth();
  const { index } = useTeam();
  const navigate = useNavigate();
  const [form, setForm] = useState({ done: '', next: '', blocked: '' });
  const [alsoWhatsApp, setAlsoWhatsApp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const cw = currentWeek();
  const week = user ? getWeek(user.member, cw.week) : null;
  const stats = user ? weekStats(user, cw.week, index) : null;

  useEffect(() => {
    if (open) setError('');
  }, [open]);

  if (!user || !week) return null;

  const now = Date.now();
  const doneToday = week.steps.filter((s) => stats.doneMap[s.id] && now - new Date(stats.doneMap[s.id]).getTime() < DAY);
  const nextStep = week.steps.find((s) => !stats.doneMap[s.id]);
  const add = (field, text) =>
    setForm((f) => ({ ...f, [field]: f[field].trim() ? `${f[field].trim()}; ${text}` : text }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.done.trim() && !form.next.trim()) return setError('Write at least what you did or what is next.');
    setBusy(true);
    setError('');
    const text = standupText(form);
    try {
      await api('/chat', { method: 'POST', body: { week: cw.week, text, tag: 'standup' } });
      if (alsoWhatsApp) shareOnWhatsApp(`*498R stand-up · ${user.name} · W${cw.week}*\n${text}\n\n${siteUrl('/chat')}`);
      setForm({ done: '', next: '', blocked: '' });
      window.dispatchEvent(new Event('chat:posted'));
      onClose();
      navigate('/chat');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} onClose={onClose} title={`Daily stand-up · W${cw.week}`}>
      <form className="form" onSubmit={submit}>
        <p className="muted small">One short message a day keeps the team in sync. It is posted to Weekly Chat.</p>
        <label className="field">
          <span>✅ Done</span>
          <textarea rows={2} value={form.done} onChange={(e) => setForm({ ...form, done: e.target.value })} placeholder="What did you finish?" />
        </label>
        {doneToday.length > 0 && (
          <div className="suggest">
            {doneToday.map((s) => (
              <button type="button" key={s.id} className="chip-btn" onClick={() => add('done', shorten(plain(s.html), 70))}>
                + {shorten(plain(s.html), 42)}
              </button>
            ))}
          </div>
        )}
        <label className="field">
          <span>➡️ Next</span>
          <textarea rows={2} value={form.next} onChange={(e) => setForm({ ...form, next: e.target.value })} placeholder="What will you do next?" />
        </label>
        {nextStep && (
          <div className="suggest">
            <button type="button" className="chip-btn" onClick={() => add('next', shorten(plain(nextStep.html), 70))}>
              + {shorten(plain(nextStep.html), 42)}
            </button>
          </div>
        )}
        <label className="field">
          <span>⛔ Blocked</span>
          <input value={form.blocked} onChange={(e) => setForm({ ...form, blocked: e.target.value })} placeholder="Anything stopping you? Leave empty if not." />
        </label>
        <label className="check-row">
          <input type="checkbox" checked={alsoWhatsApp} onChange={(e) => setAlsoWhatsApp(e.target.checked)} />
          <WhatsAppIcon /> Also share on WhatsApp
        </label>
        {error && <p className="form-error">{error}</p>}
        <button className="btn btn-primary block" disabled={busy}>
          <Send size={16} /> {busy ? 'Posting…' : 'Post stand-up'}
        </button>
      </form>
    </Sheet>
  );
}
