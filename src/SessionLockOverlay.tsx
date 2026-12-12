import { useState } from 'react';
import { csrfHeaders } from './api/csrf';

interface Props {
  state: 'Locked' | 'ReauthenticationRequired';
  onUnlock: (password: string) => Promise<void>;
  onLogout: () => void;
}

export default function SessionLockOverlay({ state, onUnlock, onLogout }: Props) {
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'password' | 'otp'>(state === 'ReauthenticationRequired' ? 'password' : 'password');
  const [challengeId, setChallengeId] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await onUnlock(password);
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unlock failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleReauthStart(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/session/reauth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await csrfHeaders()) },
        credentials: 'include',
        body: JSON.stringify({ password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.message ?? 'Unable to start reauthentication.');
        return;
      }
      setChallengeId(data.challengeId);
      setStep('otp');
      setPassword('');
    } catch {
      setError('Unable to connect to the server.');
    } finally {
      setLoading(false);
    }
  }

  async function handleReauthVerify(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await csrfHeaders()) },
        credentials: 'include',
        body: JSON.stringify({ challengeId, code }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data?.message ?? 'Invalid or expired code.');
        return;
      }
      window.location.reload();
    } catch {
      setError('Unable to connect to the server.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="session-lock-overlay" role="dialog" aria-modal="true" aria-labelledby="session-lock-title">
      <div className="session-lock-card">
        <h2 id="session-lock-title">
          {state === 'Locked' ? 'Session locked' : 'Reauthentication required'}
        </h2>
        {state === 'Locked' ? (
          <form onSubmit={handleUnlock}>
            <div className="access-field">
              <label className="visually-hidden" htmlFor="unlock-password">Password</label>
              <input id="unlock-password" type="password" placeholder="Password"
                autoComplete="current-password" value={password}
                onChange={(e) => setPassword(e.target.value)} disabled={loading} />
            </div>
            {error && <p role="alert" className="access-error">{error}</p>}
            <button type="submit" disabled={loading || !password}>
              {loading ? 'Unlocking...' : 'Unlock'}
            </button>
          </form>
        ) : step === 'password' ? (
          <form onSubmit={handleReauthStart}>
            <div className="access-field">
              <label className="visually-hidden" htmlFor="reauth-password">Password</label>
              <input id="reauth-password" type="password" placeholder="Password"
                autoComplete="current-password" value={password}
                onChange={(e) => setPassword(e.target.value)} disabled={loading} />
            </div>
            {error && <p role="alert" className="access-error">{error}</p>}
            <button type="submit" disabled={loading || !password}>
              {loading ? 'Sending...' : 'Send OTP'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleReauthVerify}>
            <div className="access-field">
              <label className="visually-hidden" htmlFor="reauth-code">Code</label>
              <input id="reauth-code" type="text" inputMode="numeric" maxLength={6}
                placeholder="Enter 6-digit code" autoComplete="one-time-code" value={code}
                onChange={(e) => setCode(e.target.value)} disabled={loading} />
            </div>
            {error && <p role="alert" className="access-error">{error}</p>}
            <button type="submit" disabled={loading || code.length !== 6}>
              {loading ? 'Verifying...' : 'Verify'}
            </button>
          </form>
        )}
        <button type="button" onClick={onLogout}>Log out</button>
      </div>
    </div>
  );
}
