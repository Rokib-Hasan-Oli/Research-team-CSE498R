import { useState } from 'react';
import { Check, Copy, KeyRound, LogOut, RotateCcw, Shuffle, Smartphone, UserRound } from 'lucide-react';
import NameForm from '../components/NameForm.jsx';
import NotifySettings from '../components/NotifySettings.jsx';
import { Avatar, Card, CardTitle } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useTeam } from '../context/TeamContext.jsx';
import { api } from '../lib/api.js';
import { memberLabel } from '../lib/plan.js';

const MIN = 2;
const MAX = 10;

function NameCard() {
  return (
    <Card>
      <CardTitle icon={UserRound}>Your name</CardTitle>
      <NameForm />
    </Card>
  );
}

function PasswordForm() {
  const { user, setSession } = useAuth();
  const [f, setF] = useState({ current: '', next: '', confirm: '' });
  const [msg, setMsg] = useState({});
  const [busy, setBusy] = useState(false);
  const len = f.next.length;
  const lenOk = len >= MIN && len <= MAX;
  const match = f.next === f.confirm;

  const save = async (e) => {
    e.preventDefault();
    if (!lenOk) return setMsg({ error: `New password must be ${MIN}–${MAX} characters` });
    if (!match) return setMsg({ error: 'The two new passwords do not match' });
    setBusy(true);
    try {
      const d = await api('/auth/password', { method: 'POST', body: { current: f.current, next: f.next } });
      setSession(d.token, d.user);
      setF({ current: '', next: '', confirm: '' });
      setMsg({ ok: 'Password changed. Other devices are logged out.' });
    } catch (err) {
      setMsg({ error: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className={user.mustChangePassword ? 'attention' : ''}>
      <CardTitle icon={KeyRound}>Change password</CardTitle>
      {user.mustChangePassword && <p className="banner warn small">You are still using the first-login password. Please set your own.</p>}
      <form className="form" onSubmit={save}>
        <label className="field">
          <span>Current password</span>
          <input type="password" autoComplete="current-password" value={f.current} onChange={(e) => setF({ ...f, current: e.target.value })} required />
        </label>
        <label className="field">
          <span>New password</span>
          <input type="password" autoComplete="new-password" maxLength={MAX} value={f.next} onChange={(e) => setF({ ...f, next: e.target.value })} required />
          <small className={len === 0 ? 'muted' : lenOk ? 'ok' : 'bad'}>
            {MIN}–{MAX} characters · {len}/{MAX}
          </small>
        </label>
        <label className="field">
          <span>Type the new password again</span>
          <input type="password" autoComplete="new-password" maxLength={MAX} value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })} required />
          {f.confirm && !match && <small className="bad">Does not match</small>}
        </label>
        {msg.ok && <p className="form-ok">{msg.ok}</p>}
        {msg.error && <p className="form-error">{msg.error}</p>}
        <button className="btn btn-primary" disabled={busy || !lenOk || !match || !f.current}>
          {busy ? 'Saving…' : 'Change password'}
        </button>
      </form>
    </Card>
  );
}

/** A short temporary password like "lpr4821" for the leader to send to a teammate. */
function tempPassword() {
  const n = new Uint32Array(1);
  crypto.getRandomValues(n);
  return `lpr${String(n[0] % 10000).padStart(4, '0')}`;
}

function LeaderReset() {
  const { user } = useAuth();
  const { users } = useTeam();
  const [id, setId] = useState('');
  const [password, setPassword] = useState(tempPassword);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({});
  const [copied, setCopied] = useState(false);
  const others = users.filter((u) => u.id !== user.id);
  const target = others.find((u) => u.id === id);
  const len = password.length;
  const lenOk = len >= MIN && len <= MAX;

  // No window.confirm(): browsers can silently block it, and then nothing happens.
  const ask = (e) => {
    e.preventDefault();
    if (!target || !lenOk) return;
    setMsg({});
    setConfirming(true);
  };

  const reset = async () => {
    setBusy(true);
    try {
      await api('/auth/reset', { method: 'POST', body: { id, password } });
      setMsg({ done: { name: target.name, id, password } });
      setCopied(false);
      setId('');
      setPassword(tempPassword());
    } catch (err) {
      setMsg({ error: err.message });
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  const copy = async () => {
    const d = msg.done;
    try {
      await navigator.clipboard.writeText(`498R Team login\nID: ${d.id}\nTemporary password: ${d.password}\n${window.location.origin}/login`);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Card>
      <CardTitle icon={RotateCcw}>Team leader: reset a password</CardTitle>
      <form className="form" onSubmit={ask}>
        <label className="field">
          <span>Teammate</span>
          <select
            value={id}
            onChange={(e) => {
              setId(e.target.value);
              setConfirming(false);
            }}
            required
          >
            <option value="">Choose…</option>
            {others.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.id})
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Temporary password</span>
          <div className="input-row">
            <input
              type="text"
              autoComplete="off"
              spellCheck={false}
              maxLength={MAX}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setConfirming(false);
              }}
              required
            />
            <button type="button" className="btn btn-soft" onClick={() => setPassword(tempPassword())} aria-label="New random password" title="New random password">
              <Shuffle size={16} />
            </button>
          </div>
          <small className={lenOk ? 'muted' : 'bad'}>
            {MIN}–{MAX} characters. Your teammate logs in with this, then sets their own.
          </small>
        </label>
        {confirming && target ? (
          <div className="reset-confirm">
            <p>
              Set <b>{target.name}</b>’s password to <code>{password}</code>? Their old password stops working and they are logged out on every device.
            </p>
            <div className="reset-actions">
              <button type="button" className="btn btn-danger" onClick={reset} disabled={busy}>
                {busy ? 'Resetting…' : 'Yes, reset'}
              </button>
              <button type="button" className="btn btn-soft" onClick={() => setConfirming(false)} disabled={busy}>
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button className="btn btn-danger" disabled={!id || !lenOk}>
            Reset password
          </button>
        )}
        {msg.error && <p className="form-error">{msg.error}</p>}
        {msg.done && (
          <div className="reset-done">
            <p className="form-ok">
              <Check size={16} /> Done. {msg.done.name} can log in now:
            </p>
            <p>
              ID <code>{msg.done.id}</code> · password <code>{msg.done.password}</code>
            </p>
            <p className="muted small">The old password no longer works. Send this to them; they will be asked to set their own password.</p>
            <button type="button" className="btn btn-soft" onClick={copy}>
              <Copy size={16} /> {copied ? 'Copied' : 'Copy login details'}
            </button>
          </div>
        )}
      </form>
    </Card>
  );
}

export default function Account() {
  const { user, logout } = useAuth();
  return (
    <div className="page narrow">
      <section className={`greet g-${user.member}`}>
        <div>
          <span className="role-num">Login ID: {user.id}</span>
          <h2>{user.name}</h2>
          <p>{memberLabel(user.member)}</p>
        </div>
        <Avatar name={user.name} member={user.member} size={72} />
      </section>
      <NotifySettings />
      <PasswordForm />
      <NameCard />
      {user.isLeader && <LeaderReset />}
      <Card>
        <CardTitle icon={Smartphone}>Use it like an app</CardTitle>
        <p className="muted small">
          On Android (Chrome): menu ⋮ → <b>Add to Home screen</b>. On iPhone (Safari): Share → <b>Add to Home Screen</b>. It opens full screen, like an app.
        </p>
      </Card>
      <button type="button" className="btn btn-soft block" onClick={logout}>
        <LogOut size={17} /> Log out
      </button>
    </div>
  );
}
