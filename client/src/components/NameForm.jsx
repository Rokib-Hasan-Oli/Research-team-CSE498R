import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { useTeam } from '../context/TeamContext.jsx';
import { api } from '../lib/api.js';

export const NAME_MAX = 30;

/** Accounts start as "Member 1" … until the person sets a real name. */
export const isDefaultName = (name) => /^Member \d+$/.test(name || '');

export default function NameForm({ onSaved, submitLabel = 'Save name' }) {
  const { user, setSession } = useAuth();
  const { renameUser } = useTeam();
  const [name, setName] = useState(isDefaultName(user.name) ? '' : user.name);
  const [msg, setMsg] = useState({});
  const [busy, setBusy] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const d = await api('/auth/profile', { method: 'PATCH', body: { name } });
      setSession(null, d.user);
      renameUser(d.user.id, d.user.name);
      setMsg({ ok: 'Name saved. Teammates now see it on Progress and in chat.' });
      onSaved?.(d.user.name);
    } catch (err) {
      setMsg({ error: err.message });
    } finally {
      setBusy(false);
    }
  };

  const clean = name.trim().replace(/\s+/g, ' ');
  return (
    <form className="form" onSubmit={save}>
      <label className="field">
        <span>Your name (shown to the team on Progress and in chat)</span>
        <input value={name} maxLength={NAME_MAX} onChange={(e) => setName(e.target.value)} placeholder="e.g. Rokib Hasan" autoComplete="name" required />
        <small className="muted">
          Teammates can mention you in chat as @{clean || 'YourName'}
        </small>
      </label>
      {msg.ok && <p className="form-ok">{msg.ok}</p>}
      {msg.error && <p className="form-error">{msg.error}</p>}
      <button className="btn btn-primary" disabled={busy || !clean || clean === user.name}>
        {busy ? 'Saving…' : submitLabel}
      </button>
    </form>
  );
}
