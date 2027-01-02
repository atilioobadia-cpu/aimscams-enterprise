import { useCallback, useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, KeyRound, Lock, Mail, ShieldCheck } from 'lucide-react';
import './staff-access.css';
import { clearCsrfToken, csrfHeaders } from './api/csrf';
import { useRouter } from './routing/router';
import { useAuth } from './session/AuthProvider';

const API_BASE = '';

type Step = 'login' | 'otp' | 'forgot' | 'reset-verify' | 'reset-password' | 'invite';

type SsoConfig = {
  enabled: boolean;
  providerLabel: string;
  allowedDomains: string[];
  allowLocalPasswordFallback: boolean;
  requireLocalOtp: boolean;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SSO_ERROR_MESSAGES: Record<string, string> = {
  sso_cancelled: 'Single Sign-On was cancelled.',
  sso_disabled: 'Single Sign-On is not enabled.',
  sso_account_not_authorized: 'Your work account is not authorized to access this system. Contact an administrator.',
  sso_domain_not_allowed: 'Sign in with an approved organisation email address.',
  sso_email_unverified: 'Your identity provider has not verified your email address.',
  sso_email_missing: 'Your identity provider did not share an email address.',
  sso_mfa_required: 'Multi-factor authentication is required by your identity provider to sign in.',
  sso_account_locked: 'Account is temporarily locked. Try again later or contact support.',
  sso_state_invalid: 'Your sign-in session expired or could not be verified. Please try again.',
  sso_token_invalid: 'Unable to verify your identity provider sign-in response. Please try again.',
  sso_otp_unavailable: 'Verification code could not be sent. Please try again or contact support.',
  sso_provider_error: 'Your identity provider could not complete sign-in.',
  sso_unavailable: 'Single Sign-On is temporarily unavailable. Use email and password if enabled.',
};

function resolveSafeReturnUrl(candidate: string | null): string {
  const value = candidate?.trim() ?? '';
  if (
    !value ||
    value.length > 512 ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.includes('\\') ||
    value.includes('://') ||
    value === '/access' ||
    value.startsWith('/access?')
  ) {
    return '/dashboard';
  }
  return value;
}

export default function StaffAccess({ initialStep = 'login' }: { initialStep?: Step }) {
  const { refresh } = useAuth();
  const { navigate } = useRouter();
  const [step, setStep] = useState<Step>(initialStep);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [challengeId, setChallengeId] = useState('');
  const [code, setCode] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [invitationTokenFromLink] = useState(() => {
    const fragment = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    return fragment.get('token') ?? new URLSearchParams(window.location.search).get('token') ?? '';
  });
  const [invitationToken, setInvitationToken] = useState(invitationTokenFromLink);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [countdown, setCountdown] = useState(0);
  const [otpSeconds, setOtpSeconds] = useState(0);
  const [otpError, setOtpError] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [ssoConfig, setSsoConfig] = useState<SsoConfig | null>(null);
  const [pendingReturnUrl, setPendingReturnUrl] = useState('/dashboard');
  const ssoHandledRef = useRef(false);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);
  const verifyOtpRef = useRef<(() => Promise<void>) | null>(null);
  const verifyResetRef = useRef<(() => Promise<void>) | null>(null);

  useEffect(() => {
    if (initialStep !== 'login') return;
    let active = true;
    fetch(`${API_BASE}/api/auth/sso/config`, {
      method: 'GET',
      credentials: 'include',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data || typeof data !== 'object') return;
        const body = data as Record<string, unknown>;
        if (body.enabled !== true) {
          setSsoConfig(null);
          return;
        }
        setSsoConfig({
          enabled: true,
          providerLabel:
            typeof body.providerLabel === 'string' && body.providerLabel.trim()
              ? body.providerLabel.trim()
              : 'Single Sign-On',
          allowedDomains: Array.isArray(body.allowedDomains)
            ? body.allowedDomains.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
            : [],
          allowLocalPasswordFallback: body.allowLocalPasswordFallback !== false,
          requireLocalOtp: body.requireLocalOtp === true,
        });
      })
      .catch(() => {
        if (active) setSsoConfig(null);
      });
    return () => {
      active = false;
    };
  }, [initialStep]);

  useEffect(() => {
    if (initialStep !== 'login' || ssoHandledRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const ssoState = params.get('sso');
    const ssoChallenge = params.get('ssoChallenge');
    const ssoError = params.get('ssoError');
    const rawReturnUrl = params.get('returnUrl');
    if (!ssoState && !ssoChallenge && !ssoError) return;

    ssoHandledRef.current = true;
    const safeReturnUrl = resolveSafeReturnUrl(rawReturnUrl);
    setPendingReturnUrl(safeReturnUrl);

    params.delete('sso');
    params.delete('ssoChallenge');
    params.delete('ssoError');
    params.delete('returnUrl');
    const cleanedSearch = params.toString();
    window.history.replaceState(
      window.history.state,
      '',
      `${window.location.pathname}${cleanedSearch ? `?${cleanedSearch}` : ''}${window.location.hash}`,
    );

    if (ssoError) {
      setError(SSO_ERROR_MESSAGES[ssoError] ?? 'Single Sign-On could not be completed. Please try again.');
      return;
    }

    if (ssoChallenge && UUID_PATTERN.test(ssoChallenge)) {
      setChallengeId(ssoChallenge);
      setCode('');
      setOtpSeconds(180);
      setInfo('Enter the 6-digit verification code sent to your work email to finish signing in.');
      setStep('otp');
      return;
    }

    if (ssoState === 'complete') {
      setLoading(true);
      setLoadingMessage('Completing Single Sign-On…');
      clearCsrfToken();
      void refresh()
        .then((nextStatus) => {
          if (nextStatus === 'authenticated') {
            navigate(safeReturnUrl, { replace: true });
          } else {
            setError('Your sign-in session could not be established. Please try again.');
          }
        })
        .finally(() => {
          setLoading(false);
          setLoadingMessage('');
        });
    }
  }, [initialStep, navigate, refresh]);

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
  useEffect(() => {
    if (step === 'otp' && code.length === 6 && !loading && !verifyingRef.current) {
      void verifyOtpRef.current?.();
    }
  }, [code, step, loading]);

  useEffect(() => {
    if (step === 'reset-verify' && code.length === 6 && !loading && !verifyingResetRef.current) {
      void verifyResetRef.current?.();
    }
  }, [code, step, loading]);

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

  const handleVerifyOtp = useCallback(async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (code.length !== 6 || loading || verifyingRef.current) return;
    verifyingRef.current = true;
    setError('');
    setLoading(true);
    setLoadingMessage('Verifying sign-in code…');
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
        setCode('');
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
      navigate(pendingReturnUrl, { replace: true });
    } catch {
      setError('Unable to connect to the server.');
      setOtpError(true);
      setCode('');
    } finally {
      verifyingRef.current = false;
      setLoading(false);
      setLoadingMessage('');
    }
  }, [challengeId, code, loading, navigate, pendingReturnUrl, refresh]);
  verifyOtpRef.current = () => handleVerifyOtp();

  async function handleResend() {
    setError('');
    setInfo('');
    setLoading(true);
    setLoadingMessage('Sending a new code…');
    const isPasswordReset = step === 'reset-verify';
    try {
      const resendUrl = isPasswordReset
        ? `${API_BASE}/api/auth/password-reset/start`
        : `${API_BASE}/api/auth/otp/resend`;
      const res = await fetch(resendUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await csrfHeaders()) },
        credentials: 'include',
        body: JSON.stringify(isPasswordReset ? { email } : { challengeId }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 429) {
        const message = 'Please wait before requesting another code.';
        setError(message);
        return;
      }
      if (res.status === 404) {
        const message = 'This email is not associated with any account.';
        setError(message);
        return;
      }
      if (res.status === 503) {
        const message = 'Email could not be sent. Contact support.';
        setError(message);
        return;
      }
      if (!res.ok) {
        const message = 'Unable to resend the code.';
        setError(message);
        return;
      }
      setChallengeId(data.challengeId);
      setCode('');
      setOtpSeconds(180);
      const message = isPasswordReset
        ? 'If the account is eligible, a new password reset code will arrive by email.'
        : 'A new sign-in code has been requested.';
      setInfo(message);
    } catch {
      const message = 'Unable to connect to the server.';
      setError(message);
    } finally {
      setLoading(false);
      setLoadingMessage('');
    }
  }

  async function handleForgotStart(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);
    setLoadingMessage('Sending password reset code…');
    try {
      const res = await fetch(`${API_BASE}/api/auth/password-reset/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await csrfHeaders()) },
        credentials: 'include',
        body: JSON.stringify({ email }),
      });
      if (res.status === 429) {
        const message = 'Too many requests. Please wait and try again.';
        setError(message);
        return;
      }
      if (res.status === 404) {
        const message = 'This email is not associated with any account.';
        setError(message);
        return;
      }
      if (res.status === 503) {
        const message = 'Email could not be sent. Contact support.';
        setError(message);
        return;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const message = 'Unable to start password recovery.';
        setError(message);
        return;
      }
      setChallengeId(data?.challengeId ?? '');
      const message = 'If the account is eligible, a password reset code will arrive by email.';
      setInfo(message);
      setCode('');
      setOtpSeconds(180);
      setStep('reset-verify');
    } catch {
      const message = 'Unable to connect to the server.';
      setError(message);
    } finally {
      setLoading(false);
      setLoadingMessage('');
    }
  }

  const handleResetVerify = useCallback(async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (code.length !== 6 || loading || verifyingResetRef.current) return;
    verifyingResetRef.current = true;
    setError('');
    setLoading(true);
    setLoadingMessage('Verifying reset code…');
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
        setOtpError(true);
        setCode('');
        return;
      }
      if (!res.ok || !data?.resetToken) {
        setError('Invalid or expired code.');
        setOtpError(true);
        setCode('');
        return;
      }
      setResetToken(data.resetToken);
      setStep('reset-password');
    } catch {
      setError('Unable to connect to the server.');
      setOtpError(true);
      setCode('');
    } finally {
      verifyingResetRef.current = false;
      setLoading(false);
      setLoadingMessage('');
    }
  }, [challengeId, code, loading]);
  verifyResetRef.current = () => handleResetVerify();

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

  async function handleAcceptInvitation(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setInfo('');
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/settings/users/accept-invitation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(await csrfHeaders()) },
        credentials: 'include',
        body: JSON.stringify({ token: invitationToken.trim(), password: newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error ?? 'This invitation is invalid or expired, or the password does not meet requirements.');
        return;
      }
      setStep('login');
      setPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setInvitationToken('');
      if (invitationTokenFromLink) {
        window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}`);
      }
      setInfo('Password set. Sign in with the invited email address and your new password.');
    } catch {
      setError('Unable to connect to the server.');
    } finally {
      setLoading(false);
    }
  }

  const renderForm = () => {
    if (step === 'invite') {
      return (
        <form onSubmit={handleAcceptInvitation}>
          <div className="access-field">
            <label className="access-label" htmlFor="invitationToken">Invitation token</label>
            <div className="access-input-wrap">
              <KeyRound className="access-input-icon" size={16} aria-hidden="true" />
              <input id="invitationToken" name="invitationToken" type="text" placeholder="Invitation token"
                autoComplete="off" value={invitationToken} onChange={(e) => setInvitationToken(e.target.value)}
                readOnly={Boolean(invitationTokenFromLink)} disabled={loading} />
            </div>
          </div>
          <div className="access-field">
            <label className="access-label" htmlFor="invitationNewPassword">Create password</label>
            <div className="access-input-wrap has-trailing">
              <Lock className="access-input-icon" size={16} aria-hidden="true" />
              <input id="invitationNewPassword" name="invitationNewPassword" type={showNewPassword ? 'text' : 'password'} placeholder="Create password"
                autoComplete="new-password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} disabled={loading} />
              <button
                type="button"
                className="access-password-toggle"
                aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowNewPassword((v) => !v)}
                disabled={loading}
              >
                {showNewPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
              </button>
            </div>
            <p className="access-help">Use at least 12 characters with uppercase, lowercase, a number, and a symbol.</p>
          </div>
          <div className="access-field">
            <label className="access-label" htmlFor="invitationConfirmPassword">Confirm password</label>
            <div className="access-input-wrap has-trailing">
              <Lock className="access-input-icon" size={16} aria-hidden="true" />
              <input id="invitationConfirmPassword" name="invitationConfirmPassword" type={showConfirmPassword ? 'text' : 'password'} placeholder="Confirm password"
                autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} disabled={loading} />
              <button
                type="button"
                className="access-password-toggle"
                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                onClick={() => setShowConfirmPassword((v) => !v)}
                disabled={loading}
              >
                {showConfirmPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
              </button>
            </div>
          </div>
          {error && <p role="alert" className="access-error">{error}</p>}
          {info && <p role="status" className="access-info">{info}</p>}
          <button type="submit" disabled={loading || !invitationToken.trim() || !newPassword || !confirmPassword}>
            {loading ? 'Setting password…' : 'Set password'}
          </button>
          <p className="access-recovery">
          <button type="button" className="access-link" onClick={() => { setStep('login'); setError(''); setInfo(''); }}>
              Back to sign in
            </button>
          </p>
        </form>
      );
    }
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
          </div>
          {loadingMessage && (
            <div className="access-progress" role="status" aria-live="polite">
              <span className="otp-spinner" aria-hidden="true" />
              <span>{loadingMessage}</span>
            </div>
          )}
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
            <label className="access-label" htmlFor="email">Email</label>
            <div className="access-input-wrap">
              <Mail className="access-input-icon" size={16} aria-hidden="true" />
              <input id="email" name="email" type="email" placeholder="Email" autoComplete="username"
                value={email} onChange={(e) => setEmail(e.target.value)} disabled={loading} />
            </div>
          </div>
          {error && <p role="alert" className="access-error">{error}</p>}
          {info && <p role="status" className="access-info">{info}</p>}
          {loadingMessage && (
            <div className="access-progress" role="status" aria-live="polite">
              <span className="otp-spinner" aria-hidden="true" />
              <span>{loadingMessage}</span>
            </div>
          )}
          <button type="submit" disabled={loading || !email}>
            {loading ? 'Sending...' : 'Send'}
          </button>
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
          </div>
          {loadingMessage && (
            <div className="access-progress" role="status" aria-live="polite">
              <span className="otp-spinner" aria-hidden="true" />
              <span>{loadingMessage}</span>
            </div>
          )}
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
            <label className="access-label" htmlFor="newPassword">New password</label>
            <div className="access-input-wrap has-trailing">
              <Lock className="access-input-icon" size={16} aria-hidden="true" />
              <input id="newPassword" name="newPassword" type={showNewPassword ? 'text' : 'password'} placeholder="New password"
                autoComplete="new-password" value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)} disabled={loading} />
              <button
                type="button"
                className="access-password-toggle"
                aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowNewPassword((v) => !v)}
                disabled={loading}
              >
                {showNewPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
              </button>
            </div>
            <p className="access-help">Use at least 12 characters with uppercase, lowercase, a number, and a symbol.</p>
          </div>
          <div className="access-field">
            <label className="access-label" htmlFor="confirmPassword">Confirm password</label>
            <div className="access-input-wrap has-trailing">
              <Lock className="access-input-icon" size={16} aria-hidden="true" />
              <input id="confirmPassword" name="confirmPassword" type={showConfirmPassword ? 'text' : 'password'} placeholder="Confirm password"
                autoComplete="new-password" value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)} disabled={loading} />
              <button
                type="button"
                className="access-password-toggle"
                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                onClick={() => setShowConfirmPassword((v) => !v)}
                disabled={loading}
              >
                {showConfirmPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
              </button>
            </div>
          </div>
          {error && <p role="alert" className="access-error">{error}</p>}
          {info && <p role="status" className="access-info">{info}</p>}
          <button type="submit" disabled={loading || !newPassword || !confirmPassword}>
            {loading ? 'Saving...' : 'Submit'}
          </button>
        </form>
      );
    }
    const loginLocked = countdown > 0;
    const showSso = Boolean(ssoConfig?.enabled);
    const showLocalForm = !showSso || ssoConfig?.allowLocalPasswordFallback !== false;
    const ssoStartHref = pendingReturnUrl && pendingReturnUrl !== '/dashboard'
      ? `/api/auth/sso/start?returnUrl=${encodeURIComponent(pendingReturnUrl)}`
      : '/api/auth/sso/start';
    return (
      <div className="access-login-stack">
        {showSso && ssoConfig && (
          <div className="access-sso-block">
            <button
              type="button"
              className="access-sso-button"
              disabled={loading || loginLocked}
              onClick={() => window.location.assign(ssoStartHref)}
            >
              <ShieldCheck size={16} aria-hidden="true" />
              <span>Sign in with {ssoConfig.providerLabel}</span>
            </button>
            {ssoConfig.allowedDomains.length === 1 && (
              <p className="access-sso-hint">
                Use your @{ssoConfig.allowedDomains[0]} work email
              </p>
            )}
          </div>
        )}
        {showSso && showLocalForm && (
          <div className="access-divider">
            <span>or sign in with email and password</span>
          </div>
        )}
        {!showLocalForm && error && <p role="alert" className="access-error">{error}</p>}
        {!showLocalForm && info && <p role="status" className="access-info">{info}</p>}
        {!showLocalForm && loadingMessage && (
          <div className="access-progress" role="status" aria-live="polite">
            <span className="otp-spinner" aria-hidden="true" />
            <span>{loadingMessage}</span>
          </div>
        )}
        {showLocalForm && (
          <form onSubmit={handleLogin}>
            <div className="access-field">
              <label className="access-label" htmlFor="username">Email</label>
              <div className="access-input-wrap">
                <Mail className="access-input-icon" size={16} aria-hidden="true" />
                <input id="username" name="username" type="email" placeholder="name@example.com"
                  autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)}
                  disabled={loading || loginLocked} />
              </div>
            </div>
            <div className="access-field">
              <label className="access-label" htmlFor="password">Password</label>
              <div className="access-input-wrap has-trailing">
                <KeyRound className="access-input-icon" size={16} aria-hidden="true" />
                <input id="password" name="password" type={showPassword ? 'text' : 'password'} placeholder="Password"
                  autoComplete="current-password" value={password}
                  onChange={(e) => setPassword(e.target.value)} disabled={loading || loginLocked} />
                <button
                  type="button"
                  className="access-password-toggle"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((v) => !v)}
                  disabled={loading || loginLocked}
                >
                  {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                </button>
              </div>
            </div>
            {error && <p role="alert" className="access-error">{error}</p>}
            {info && <p role="status" className="access-info">{info}</p>}
            {loadingMessage && (
              <div className="access-progress" role="status" aria-live="polite">
                <span className="otp-spinner" aria-hidden="true" />
                <span>{loadingMessage}</span>
              </div>
            )}
            {countdown > 0 && <p className="access-countdown">Locked for {countdown}s</p>}
            <p className="access-recovery">
              <button type="button" className="access-link" disabled={loginLocked} onClick={() => { setStep('forgot'); setError(''); setInfo(''); }}>
                Forgot password
              </button>
            </p>
            <button type="submit" disabled={loading || loginLocked || !email || !password}>
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
          </form>
        )}
      </div>
    );
  };

  const pageTitle = {
    login: 'Login',
    otp: 'Verify your sign in',
    forgot: 'Enter your registered email address',
    'reset-verify': 'Verify your email',
    'reset-password': 'Set your password',
    invite: 'Accept invitation',
  }[step];

  return (
    <div className="access-page">
      <main className="access-main">
        <div className="access-shell">
          <div className="access-hero">
            <a className="access-brand" href="/" aria-label="Mafanikio home">
              <span role="img" aria-label="Mafanikio" className="access-logo" />
            </a>
            <h1 id="access-title">{pageTitle}</h1>
          </div>
          <section className="access-card" aria-labelledby="access-title">
            {renderForm()}
          </section>
          {(step === 'forgot' || step === 'reset-verify' || step === 'reset-password' || step === 'otp') && (
            <p className="access-back-row">
              <button type="button" className="access-link" onClick={() => { setStep('login'); setError(''); setInfo(''); }} disabled={loading}>
                Back to sign in
              </button>
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
