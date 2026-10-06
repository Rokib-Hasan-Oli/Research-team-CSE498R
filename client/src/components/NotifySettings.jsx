import { useEffect, useState } from 'react';
import { Bell, BellOff, BellRing, X } from 'lucide-react';
import { useLocalState } from '../lib/hooks.js';
import { currentSubscription, disableNotifications, enableNotifications, notifySupported, permission, showLocalNotification } from '../lib/notify.js';
import { Card, CardTitle } from './ui.jsx';

function useNotifyState() {
  const [perm, setPerm] = useState(permission());
  const [push, setPush] = useState(false);
  const refresh = async () => {
    setPerm(permission());
    setPush(!!(await currentSubscription()));
  };
  useEffect(() => {
    refresh();
  }, []);
  return { perm, push, refresh };
}

/** Account page card: turn chat notifications on or off for this device. */
export default function NotifySettings() {
  const { perm, push, refresh } = useNotifyState();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const turnOn = async () => {
    setBusy(true);
    setMsg('');
    try {
      const mode = await enableNotifications();
      if (mode === 'denied') setMsg('Notifications are blocked. Allow them in your browser’s site settings (the lock icon next to the address), then try again.');
      else if (mode === 'local') setMsg('On, but only while the site is open: push is not set up on the server yet (VAPID keys).');
      else showLocalNotification('Notifications are on', 'You will get a message like this when a teammate writes in Weekly Chat.');
    } catch (e) {
      setMsg(e.message);
    } finally {
      setBusy(false);
      refresh();
    }
  };
  const turnOff = async () => {
    setBusy(true);
    await disableNotifications();
    setBusy(false);
    setMsg('Push notifications are off on this device.');
    refresh();
  };

  return (
    <Card>
      <CardTitle icon={BellRing}>Chat notifications</CardTitle>
      {!notifySupported() ? (
        <p className="muted small">
          This browser does not support notifications. On iPhone, first add the site to your Home Screen (Share → Add to Home Screen), then open it from there.
        </p>
      ) : (
        <>
          <p className="notify-state">
            {push ? (
              <>
                <Bell size={16} className="ok-icon" /> <b>On for this device</b>, even when the site is closed.
              </>
            ) : perm === 'granted' ? (
              <>
                <Bell size={16} /> <b>On while the site is open.</b>
              </>
            ) : perm === 'denied' ? (
              <>
                <BellOff size={16} /> <b>Blocked</b> in this browser’s settings.
              </>
            ) : (
              <>
                <BellOff size={16} /> <b>Off.</b> Get a notification when a teammate writes in Weekly Chat.
              </>
            )}
          </p>
          <div className="row-btns">
            {!push && perm !== 'denied' && (
              <button type="button" className="btn btn-primary sm" onClick={turnOn} disabled={busy}>
                <Bell size={15} /> Turn on notifications
              </button>
            )}
            {push && (
              <button type="button" className="btn btn-soft sm" onClick={turnOff} disabled={busy}>
                <BellOff size={15} /> Turn off on this device
              </button>
            )}
          </div>
          <p className="muted small">Each phone or computer is turned on separately. On iPhone, add the site to your Home Screen first.</p>
        </>
      )}
      {msg && <p className="form-ok small">{msg}</p>}
    </Card>
  );
}

/** One-line prompt in Weekly Chat until notifications are turned on (or dismissed). */
export function NotifyPrompt() {
  const [hidden, setHidden] = useLocalState('notify-prompt-hidden', false);
  const [perm, setPerm] = useState(permission());
  const [busy, setBusy] = useState(false);
  if (hidden || perm !== 'default') return null;
  return (
    <div className="notify-prompt">
      <BellRing size={16} />
      <span>Get a notification when a teammate writes here.</span>
      <button
        type="button"
        className="btn btn-primary sm"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await enableNotifications();
          } catch {}
          setBusy(false);
          setPerm(permission());
        }}
      >
        Turn on
      </button>
      <button type="button" className="icon-btn sm" onClick={() => setHidden(true)} aria-label="Hide">
        <X size={14} />
      </button>
    </div>
  );
}
