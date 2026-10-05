import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, KeyRound, LogIn, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from || '/my-work';
  const [id, setId] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (user) return <Navigate to={from} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(id, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-page">
      <form className="login-card" onSubmit={submit}>
        <img src="/icon.svg" alt="" width="56" height="56" className="login-logo" />
        <h2>Welcome back</h2>
        <p className="muted">Log in to see your weekly tasks, tick them off and chat with the team.</p>

        <label className="field">
          <span>Member ID</span>
          <div className="input-icon">
            <UserRound size={18} />
            <input
              value={id}
              onChange={(e) => setId(e.target.value)}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="Your login ID"
              required
            />
          </div>
        </label>

        <label className="field">
          <span>Password</span>
          <div className="input-icon">
            <KeyRound size={18} />
            <input
              type={show ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              maxLength={10}
              placeholder="2–10 characters"
              required
            />
            <button type="button" className="icon-btn sm" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>
              {show ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </label>

        {error && <p className="form-error">{error}</p>}

        <button className="btn btn-primary block lg" disabled={busy}>
          <LogIn size={18} /> {busy ? 'Logging in…' : 'Continue'}
        </button>
        <p className="muted small center">Forgot your ID or password? Ask your team leader to reset it.</p>
      </form>
    </div>
  );
}
