import { useEffect, useRef, useState } from 'react';
import './staff-access.css';
import { clearCsrfToken, csrfHeaders } from './api/csrf';
import logo from './assets/mfsl_logo.png';
import { useRouter } from './routing/router';
import { useAuth } from './session/AuthProvider';

const API_BASE = '';

type Step = 'login' | 'otp' | 'forgot' | 'reset-verify' | 'reset-password';

export default function StaffAccess() {
  const { refresh } = useAuth();
  const { navigate } = useRouter();
  const [step, setStep] = useState<Step>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [challengeId, setChallengeId] = useState('');
  const [code, setCode] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [otpSeconds, setOtpSeconds] = useState(0);
  const [otpError, setOtpError] = useState(false);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = window.setInterval(() => {
      setCountdown((value) => (value > 0 ? value - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [countdown]);

  const verifyingRef = useRef(false);
  const verifyingResetRef = useRef(false);
  const completingResetRef = useRef(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: intentional
  useEffect(() => {
    if (step === 'otp' && code.length === 6 && !loading && !verifyingRef.current) {
      verifyingRef.current = true;
      void handleVerifyOtp().finally(() => { verifyingRef.current = false; });
    }
  }, [code, step, loading]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (otpSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setOtpSeconds((value) => (value > 0 ? value - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [otpSeconds]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await csrfHeaders()) },
        credentials: 'include',
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 423) {
        setError(data?.message ?? 'Account locked.');
        setCountdown(data?.retryAfterSeconds ?? 0);
        return;
      }
      if (res.status === 429) {
        setError('Too many requests. Please wait and try again.');
        return;
      }
      if (res.status === 503) {
        setError('Email could not be sent. Contact support.');
        return;
      }
      if (!res.ok) {
        setError('Invalid email or password.');
        return;
      }
      if (data?.signedIn) {
        clearCsrfToken();
        await refresh();
        navigate('/dashboard', { replace: true });
        return;
      }
      if (!data?.challengeId) {
        setError('Unable to start sign in. Please try again.');
        return;
      }
      setChallengeId(data.challengeId);
      setCode('');
      setOtpSeconds(180);
      setStep('otp');
    } catch {
      setError('Unable to connect to the server.');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (code.length !== 6 || loading) return;
    setError('');
    setLoading(true);
    setOtpError(false);
    try {
      const res = await fetch(`${API_BASE}/api/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await csrfHeaders()) },
        credentials: 'include',
        body: JSON.stringify({ challengeId, code }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 423) {
        setError(data?.message ?? 'Account locked.');
        setCountdown(data?.retryAfterSeconds ?? 0);
        setOtpError(true);
        return;
      }
      if (!res.ok) {
        setError('Invalid or expired code.');
        setOtpError(true);
        setCode('');
        return;
      }
      clearCsrfToken();
      await refresh();
      navigate('/dashboard', { replace: true });
    } catch {
      setError('Unable to connect to the server.');
      setOtpError(true);
    } finally {
      setLoading(false);
    }
  }

  async function handleResend() {
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/otp/resend`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await csrfHeaders()) },
        credentials: 'include',
        body: JSON.stringify({ challengeId }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 429) {
        setError('Please wait before requesting another code.');
        return;
      }
      if (res.status === 503) {
        setError('Email could not be sent. Contact support.');
        return;
      }
      if (!res.ok) {
        setError('Unable to resend the code.');
        return;
      }
      setChallengeId(data.challengeId);
      setOtpSeconds(180);
      setInfo('A new OTP has been sent.');
    } catch {
      setError('Unable to connect to the server.');
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotStart(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/password-reset/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await csrfHeaders()) },
        credentials: 'include',
        body: JSON.stringify({ email }),
      });
      if (res.status === 429) {
        setError('Too many requests. Please wait and try again.');
        return;
      }
      if (res.status === 503) {
        setError('Email could not be sent. Contact support.');
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError('Unable to start password recovery.');
        return;
      }
      setChallengeId(data?.challengeId ?? '');
      setInfo('If the account exists, an OTP has been sent.');
      setCode('');
      setOtpSeconds(180);
      setStep('reset-verify');
    } catch {
      setError('Unable to connect to the server.');
    } finally {
      setLoading(false);
    }
  }

  async function handleResetVerify(e: React.FormEvent) {
    e.preventDefault();
    if (verifyingResetRef.current) return;
    verifyingResetRef.current = true;
    setError('');
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/password-reset/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await csrfHeaders()) },
        credentials: 'include',
        body: JSON.stringify({ challengeId, code }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 423) {
        setError(data?.message ?? 'Account locked.');
        setCountdown(data?.retryAfterSeconds ?? 0);
        return;
      }
      if (!res.ok || !data?.resetToken) {
        setError('Invalid or expired code.');
        return;
      }
      setResetToken(data.resetToken);
      setStep('reset-password');
    } catch {
      setError('Unable to connect to the server.');
    } finally {
      verifyingResetRef.current = false;
      setLoading(false);
    }
  }

  async function handleResetComplete(e: React.FormEvent) {
    e.preventDefault();
    if (completingResetRef.current) return;
    const submitted = new FormData(e.currentTarget as HTMLFormElement);
    const submittedPassword = String(submitted.get('newPassword') ?? '');
    const submittedConfirm = String(submitted.get('confirmPassword') ?? '');
    setError('');
    if (submittedPassword !== submittedConfirm) {
      setError('Passwords do not match.');
      return;
    }
    completingResetRef.current = true;
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/auth/password-reset/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await csrfHeaders()) },
        credentials: 'include',
        body: JSON.stringify({ resetToken, newPassword: submittedPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 423) {
        setError(data?.message ?? 'Account locked.');
        setCountdown(data?.retryAfterSeconds ?? 0);
        return;
      }
      if (!res.ok) {
        setError(data?.message ?? 'The reset code has expired or was already used. Please request a new one.');
        return;
      }
      setInfo('Password updated. Please sign in with your new password.');
      setStep('login');
      setPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setResetToken('');
      setCode('');
    } catch {
      setError('Unable to connect to the server.');
    } finally {
      completingResetRef.current = false;
      setLoading(false);
    }
  }

  const renderForm = () => {
    if (step === 'otp') {
      return (
        <form onSubmit={handleVerifyOtp}>
          <div className="access-field otp-boxes">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <input
                key={i === 0 ? 'otp-first' : `otp-${i}`}

                ref={(el) => { otpRefs.current[i] = el; }}
                type="text"
                inputMode="numeric"
                maxLength={1}
                autoComplete={i === 0 ? 'one-time-code' : 'off'}
                value={code[i] || ''}
                disabled={loading}
                className={otpError ? 'otp-box otp-box--error' : 'otp-box'}
                onChange={(e) => {
                  const raw = e.target.value;
                  const digits = raw.replace(/\D/g, '');
                  if (digits.length > 1) {
                    const newCode = code.split('');
                    for (let j = 0; j < digits.length && i + j < 6; j++) {
                      newCode[i + j] = digits[j];
                    }
                    const joined = newCode.join('').slice(0, 6);
                    setCode(joined);
                    setOtpError(false);
                    const nextIdx = Math.min(i + digits.length, 5);
                    otpRefs.current[nextIdx]?.focus();
                  } else {
                    const val = digits.slice(-1);
                    const newCode = code.split('');
                    newCode[i] = val;
                    const joined = newCode.join('').slice(0, 6);
                    setCode(joined);
                    setOtpError(false);
                    if (val && i < 5) {
                      otpRefs.current[i + 1]?.focus();
                    }
                  }
                }}
                onPaste={(e) => {
                  e.preventDefault();
                  const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
                  if (pasted) {
                    setCode(pasted);
                    setOtpError(false);
                    const nextIdx = Math.min(pasted.length, 5);
                    otpRefs.current[nextIdx]?.focus();
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Backspace' && !code[i] && i > 0) {
                    otpRefs.current[i - 1]?.focus();
                  }
                }}
              />
            ))}
            {loading && <div className="otp-spinner" role="status" aria-label="Verifying" />}
          </div>
          <button type="submit" className="button-primary" disabled={loading || code.length !== 6}>
            {loading ? 'Verifying…' : 'Verify'}
          </button>
          {error && <p role="alert" className="access-error">{error}</p>}
          {info && <p role="status" className="access-info">{info}</p>}
          {countdown > 0 && <p className="access-countdown">Locked for {countdown}s</p>}
          <p className="access-countdown">
            {otpSeconds > 0 ? `OTP expires in ${otpSeconds}s` : 'OTP expired'}
          </p>
          {otpSeconds <= 0 && (
            <button type="button" onClick={handleResend} disabled={loading}>
              {loading ? 'Sending...' : 'Resend OTP'}
            </button>
          )}
        </form>
      );
    }
    if (step === 'forgot') {
      return (
        <form onSubmit={handleForgotStart}>
          <div className="access-field">
            <label className="visually-hidden" htmlFor="email">Email</label>
            <input id="email" name="email" type="email" placeholder="Email" autoComplete="username"
              value={email} onChange={(e) => setEmail(e.target.value)} disabled={loading} />
          </div>
          {error && <p role="alert" className="access-error">{error}</p>}
          {info && <p role="status" className="access-info">{info}</p>}
          <button type="submit" disabled={loading || !email}>
            {loading ? 'Sending...' : 'Send OTP'}
          </button>
          <button type="button" onClick={() => setStep('login')} disabled={loading}>Back to sign in</button>
        </form>
      );
    }
    if (step === 'reset-verify') {
      return (
        <form onSubmit={handleResetVerify}>
          <div className="access-field otp-boxes">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <input
                key={i === 0 ? 'otp-first' : `otp-${i}`}

                ref={(el) => { otpRefs.current[i] = el; }}
                type="text"
                inputMode="numeric"
                maxLength={1}
                autoComplete={i === 0 ? 'one-time-code' : 'off'}
                value={code[i] || ''}
                disabled={loading}
                className={otpError ? 'otp-box otp-box--error' : 'otp-box'}
                onChange={(e) => {
                  const raw = e.target.value;
                  const digits = raw.replace(/\D/g, '');
                  if (digits.length > 1) {
                    const newCode = code.split('');
                    for (let j = 0; j < digits.length && i + j < 6; j++) {
                      newCode[i + j] = digits[j];
                    }
                    const joined = newCode.join('').slice(0, 6);
                    setCode(joined);
                    setOtpError(false);
                    const nextIdx = Math.min(i + digits.length, 5);
                    otpRefs.current[nextIdx]?.focus();
                  } else {
                    const val = digits.slice(-1);
                    const newCode = code.split('');
                    newCode[i] = val;
                    const joined = newCode.join('').slice(0, 6);
                    setCode(joined);
                    setOtpError(false);
                    if (val && i < 5) {
                      otpRefs.current[i + 1]?.focus();
                    }
                  }
                }}
                onPaste={(e) => {
                  e.preventDefault();
                  const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
                  if (pasted) {
                    setCode(pasted);
                    setOtpError(false);
                    const nextIdx = Math.min(pasted.length, 5);
                    otpRefs.current[nextIdx]?.focus();
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Backspace' && !code[i] && i > 0) {
                    otpRefs.current[i - 1]?.focus();
                  }
                }}
              />
            ))}
            {loading && <div className="otp-spinner" role="status" aria-label="Verifying" />}
          </div>
          <button type="submit" className="button-primary" disabled={loading || code.length !== 6}>
            {loading ? 'Verifying…' : 'Verify'}
          </button>
          {error && <p role="alert" className="access-error">{error}</p>}
          <p className="access-countdown">
            {otpSeconds > 0 ? `OTP expires in ${otpSeconds}s` : 'OTP expired'}
          </p>
          {countdown > 0 && <p className="access-countdown">Locked for {countdown}s</p>}
          {otpSeconds <= 0 && (
            <button type="button" onClick={handleResend} disabled={loading}>
              {loading ? 'Sending...' : 'Resend OTP'}
            </button>
          )}
        </form>
      );
    }
    if (step === 'reset-password') {
      return (
        <form onSubmit={handleResetComplete}>
          <div className="access-field">
            <label className="visually-hidden" htmlFor="newPassword">New password</label>
            <input id="newPassword" name="newPassword" type="password" placeholder="New password"
              autoComplete="new-password" value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)} disabled={loading} />
          </div>
          <div className="access-field">
            <label className="visually-hidden" htmlFor="confirmPassword">Confirm password</label>
            <input id="confirmPassword" name="confirmPassword" type="password" placeholder="Confirm password"
              autoComplete="new-password" value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)} disabled={loading} />
          </div>
          {error && <p role="alert" className="access-error">{error}</p>}
          {info && <p role="status" className="access-info">{info}</p>}
          <button type="submit" disabled={loading || !newPassword || !confirmPassword}>
            {loading ? 'Saving...' : 'Reset password'}
          </button>
        </form>
      );
    }
    return (
      <form onSubmit={handleLogin}>
        <div className="access-field">
          <label className="visually-hidden" htmlFor="username">Email</label>
          <input id="username" name="username" type="email" placeholder="Email"
            autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)}
            disabled={loading} />
        </div>
        <div className="access-field">
          <label className="visually-hidden" htmlFor="password">Password</label>
          <input id="password" name="password" type="password" placeholder="Password"
            autoComplete="current-password" value={password}
            onChange={(e) => setPassword(e.target.value)} disabled={loading} />
        </div>
        {error && <p role="alert" className="access-error">{error}</p>}
        {info && <p role="status" className="access-info">{info}</p>}
        {countdown > 0 && <p className="access-countdown">Locked for {countdown}s</p>}
        <button type="submit" disabled={loading || !email || !password}>
          {loading ? 'Signing in...' : 'Sign in'}
        </button>
        <p className="access-recovery">
          <button type="button" className="access-link" onClick={() => { setStep('forgot'); setError(''); setInfo(''); }}>
            Forgot password
          </button>
        </p>
      </form>
    );
  };

  return (
    <div className="access-page">
      <main className="access-main">
        <div className="access-shell">
          <div className="access-banner access-banner--centered">
            <a className="access-brand" href="/"><img src={logo} alt="MFSL" className="access-logo access-logo--large" /></a>
          </div>
          <section className="access-card" aria-labelledby="access-title">
            <h1 id="access-title" style={{ textAlign: 'center' }}>Login</h1>
            {renderForm()}
          </section>
        </div>
      </main>
    </div>
  );
}
