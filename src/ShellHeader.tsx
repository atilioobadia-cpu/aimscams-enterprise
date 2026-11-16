import { useEffect, useState } from 'react';
import { Building2, ChevronDown, LogOut, Mail, UserCog, UsersRound } from 'lucide-react';
import logo from './assets/mfsl_logo.png';

type Session =
  | { kind: 'loading' }
  | { kind: 'anonymous' }
  | { kind: 'unavailable' }
  | { kind: 'authenticated'; name: string; email: string | null };

function readSession(value: unknown): Session {
  if (typeof value !== 'object' || value === null || !('authenticated' in value)) return { kind: 'unavailable' };
  if (value.authenticated === false) return { kind: 'anonymous' };
  if (value.authenticated !== true || !('userId' in value) || typeof value.userId !== 'string' || !value.userId) {
    return { kind: 'unavailable' };
  }
  const email = 'email' in value && typeof value.email === 'string' && value.email.trim() ? value.email.trim() : null;
  const name = 'name' in value && typeof value.name === 'string' && value.name.trim() ? value.name.trim() : email ?? 'Staff account';
  return { kind: 'authenticated', name, email };
}

export default function ShellHeader() {
  const [session, setSession] = useState<Session>({ kind: 'loading' });
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    async function loadSession() {
      try {
        const response = await fetch('/api/auth/me', { credentials: 'include', signal: controller.signal });
        if (controller.signal.aborted) return;
        if (response.status === 401) {
          setSession({ kind: 'anonymous' });
        } else if (!response.ok) {
          setSession({ kind: 'unavailable' });
        } else {
          const value: unknown = await response.json();
          if (!controller.signal.aborted) setSession(readSession(value));
        }
      } catch {
        if (!controller.signal.aborted) setSession({ kind: 'unavailable' });
      }
    }
    void loadSession();
    return () => controller.abort();
  }, []);

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    setSignOutError('');
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
      if (!response.ok) {
        setSignOutError('Could not sign out. Try again.');
        return;
      }
      window.location.assign('/access');
    } catch {
      setSignOutError('Could not sign out. Try again.');
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <header className="shell-header">
      <span className="shell-logo"><img src={logo} alt="MFSL" /></span>
      <div className="shell-brand">
        <strong>AIMSCAMS Enterprise</strong>
        <span>Application shell preview</span>
      </div>
      <div className="shell-header-controls">
        <span className="shell-language">
          <svg width="30" height="20" viewBox="0 0 30 20" role="img" aria-label="Tanzania">
            <rect width="30" height="20" fill="#00a3dd" />
            <path d="M0 0H30L0 20Z" fill="#1eb53a" />
            <path d="M-2 21.33L32 -1.33" stroke="#fcd116" strokeWidth="8" />
            <path d="M-2 21.33L32 -1.33" stroke="#000" strokeWidth="5.4" />
          </svg>
          English
        </span>
        <span className="shell-branch"><Building2 size={16} aria-hidden="true" /><span><span>Branch</span><br /><small>Not connected</small></span></span>
        {session.kind === 'authenticated' ? (
          <details className="shell-profile" onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.currentTarget.open = false;
              event.currentTarget.querySelector('summary')?.focus();
            }
          }} onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
          }}>
            <summary aria-label={`Account menu for ${session.name}`}>
              <span className="shell-avatar"><UserCog size={17} aria-hidden="true" /></span>
              <span className="shell-profile-name">{session.name}</span><ChevronDown size={14} aria-hidden="true" />
            </summary>
            <div className="shell-profile-menu">
              {session.email && <a href={`mailto:${encodeURIComponent(session.email)}`}><Mail size={15} aria-hidden="true" />{session.email}</a>}
              <span className="shell-profile-unavailable"><UsersRound size={15} aria-hidden="true" />My groups (not connected)</span>
              {signOutError && <p role="alert">{signOutError}</p>}
              <button type="button" aria-disabled={signingOut} onClick={() => void signOut()}>
                <LogOut size={15} aria-hidden="true" />{signingOut ? 'Signing out…' : 'Log out'}
              </button>
            </div>
          </details>
        ) : (
          <div className="shell-session-state">
            {session.kind === 'loading' ? 'Checking session' : session.kind === 'unavailable' ? 'Session unavailable' : null}
            {session.kind !== 'loading' && <a href="/access"><span className="shell-avatar"><UserCog size={17} aria-hidden="true" /></span>Staff sign in</a>}
          </div>
        )}
      </div>
    </header>
  );
}
