import { useState } from 'react';
import { Building2, ChevronDown, LogOut, Mail, UserRound } from 'lucide-react';
import logo from './assets/mfsl_logo_systm.png';
import { Link, useRouter } from './routing/router';
import { useAuth } from './session/AuthProvider';

export default function ShellHeader() {
  const { status, user, signOut } = useAuth();
  const { navigate } = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  const branchNames = user?.branchNames ?? [];
  const branchLabel = branchNames.length
    ? branchNames.length === 1 ? branchNames[0] : `${branchNames.length} assigned branches`
    : user?.hasAccessToAllBranches ? 'All branches' : 'No branch assigned';
  const branchTitle = branchNames.length > 1 ? branchNames.join(', ') : branchLabel;

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    setSignOutError('');
    const ok = await signOut();
    setSigningOut(false);
    if (ok) {
      navigate('/access', { replace: true });
      return;
    }
    setSignOutError('Could not sign out. Try again.');
  }

  return (
    <header className="shell-header">
      <div className="shell-brand">
        <img className="shell-brand-logo" src={logo} alt="Mafanikio" />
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
        {user && <span className="shell-branch" title={branchTitle}><Building2 size={16} aria-hidden="true" /><span><span>Branch</span><br /><small>{branchLabel}</small></span></span>}
        {status === 'authenticated' && user ? (
          <details className="shell-profile" onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.currentTarget.open = false;
              event.currentTarget.querySelector('summary')?.focus();
            }
          }} onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
          }}>
            <summary aria-label={`Account menu for ${user.name}`}>
              <span className="shell-avatar"><UserRound size={17} aria-hidden="true" /></span>
              <span className="shell-profile-name">{user.name}</span><ChevronDown size={14} aria-hidden="true" />
            </summary>
            <div className="shell-profile-menu">
              {user.email && <a href={`mailto:${encodeURIComponent(user.email)}`}><Mail size={15} aria-hidden="true" />{user.email}</a>}
              <span className="shell-profile-meta">My groups</span>
              {signOutError && <p role="alert">{signOutError}</p>}
              <button type="button" aria-disabled={signingOut} onClick={() => void handleSignOut()}>
                <LogOut size={15} aria-hidden="true" />{signingOut ? 'Signing out…' : 'Log out'}
              </button>
            </div>
          </details>
        ) : (
          <div className="shell-session-state">
            {status === 'loading' ? 'Checking session' : status === 'unavailable' ? 'Session check failed' : null}
            {status !== 'loading' && <Link to="/access"><span className="shell-avatar"><UserRound size={17} aria-hidden="true" /></span>Staff sign in</Link>}
          </div>
        )}
      </div>
    </header>
  );
}
