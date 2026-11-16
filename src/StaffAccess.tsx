import { useEffect, useState } from 'react';
import './staff-access.css';
import logo from './assets/mfsl_logo.png';

const API_BASE = '';

export default function StaffAccess() {
  const [step, setStep] = useState<'login' | 'otp' | 'dashboard'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [challengeId, setChallengeId] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [userId, setUserId] = useState('');
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    fetch(`${API_BASE}/api/auth/me`, { credentials: 'include' })
      .then((res) => {
        if (res.ok) return res.json();
        return null;
      })
      .then((data) => {
        if (data?.authenticated) {
          setUserId(data.userId);
          setStep('dashboard');
        }
      })
      .catch(() => {})
      .finally(() => setCheckingSession(false));
  }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) {
        setError('Invalid email or password.');
        return;
      }
      const data = await res.json();
      setChallengeId(data.challengeId);
      setStep('otp');
    } catch {
      setError('Unable to connect to the server.');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ challengeId, code }),
      });
      if (!res.ok) {
        setError('Invalid or expired code.');
        return;
      }
      const data = await res.json();
      setUserId(data.userId);
      setStep('dashboard');
    } catch {
      setError('Unable to connect to the server.');
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    await fetch(`${API_BASE}/api/auth/logout`, {
      method: 'POST',
      credentials: 'include',
    });
    setStep('login');
    setEmail('');
    setPassword('');
    setCode('');
    setChallengeId('');
    setUserId('');
  }

  if (checkingSession) {
    return (
      <div className="access-page">
        <main className="access-main">
          <div className="access-shell">
            <div className="access-banner">
              <a className="access-brand" href="/"><img src={logo} alt="MFSL" className="access-logo" /></a>
              <h1 id="access-title">Loading</h1>
            </div>
            <section className="access-card" aria-labelledby="access-title">
              <p>Checking session...</p>
            </section>
          </div>
        </main>
      </div>
    );
  }

  if (step === 'dashboard') {
    return (
      <div className="access-page">
        <main className="access-main">
          <div className="access-shell">
            <div className="access-banner">
              <a className="access-brand" href="/"><img src={logo} alt="MFSL" className="access-logo" /></a>
              <h1 id="access-title">Dashboard</h1>
            </div>
            <section className="access-card" aria-labelledby="access-title">
              <p>Welcome, {userId}</p>
              <a className="access-dashboard-link" href="/dashboard">Open dashboard</a>
              <button type="button" onClick={handleLogout}>Log out</button>
            </section>
          </div>
        </main>
      </div>
    );
  }

  if (step === 'otp') {
    return (
      <div className="access-page">
        <main className="access-main">
          <div className="access-shell">
            <div className="access-banner">
              <a className="access-brand" href="/"><img src={logo} alt="MFSL" className="access-logo" /></a>
              <h1 id="access-title">Verify code</h1>
            </div>
            <section className="access-card" aria-labelledby="access-title">
              <form onSubmit={handleVerifyOtp}>
                <div className="access-field">
                  <label className="visually-hidden" htmlFor="code">Verification code</label>
                  <input
                    id="code"
                    name="code"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="Enter 6-digit code"
                    autoComplete="one-time-code"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    disabled={loading}
                  />
                </div>
                {error && <p role="alert" className="access-error">{error}</p>}
                <button type="submit" disabled={loading || code.length !== 6}>
                  {loading ? 'Verifying...' : 'Verify'}
                </button>
              </form>
            </section>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="access-page">
      <main className="access-main">
        <div className="access-shell">
          <div className="access-banner access-banner--centered">
            <a className="access-brand" href="/"><img src={logo} alt="MFSL" className="access-logo access-logo--large" /></a>
          </div>
          <section className="access-card" aria-labelledby="access-title">
            <h1 id="access-title" className="visually-hidden">Login</h1>
            <form onSubmit={handleLogin}>
              <div className="access-field">
                <label className="visually-hidden" htmlFor="username">Email</label>
                <input
                  id="username"
                  name="username"
                  type="email"
                  placeholder="Email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={loading}
                />
              </div>
              <div className="access-field">
                <label className="visually-hidden" htmlFor="password">Password</label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  placeholder="Password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                />
              </div>
              {error && <p role="alert" className="access-error">{error}</p>}
              <button type="submit" disabled={loading || !email || !password}>
                {loading ? 'Signing in...' : 'Sign in'}
              </button>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
}
