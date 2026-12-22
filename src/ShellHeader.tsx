import { Building2, UserRound } from 'lucide-react';
import logo from './assets/mfsl_logo_systm.png';
import { Link } from './routing/router';
import { useAuth } from './session/AuthProvider';

export default function ShellHeader() {
  const { status, user } = useAuth();
  const branchNames = user?.branchNames ?? [];
  const branchLabel = branchNames.length
    ? branchNames.length === 1 ? branchNames[0] : `${branchNames.length} assigned branches`
    : user?.hasAccessToAllBranches ? 'All branches' : 'No branch assigned';
  const branchTitle = branchNames.length > 1 ? branchNames.join(', ') : branchLabel;

  return (
    <header className="shell-header">
      <div className="shell-brand">
        <img className="shell-brand-logo" src={logo} alt="Mafanikio" />
      </div>
      <div className="shell-header-controls">
        <span className="shell-language">
          <svg width="28" height="18" viewBox="0 0 30 20" role="img" aria-label="Tanzania">
            <rect width="30" height="20" fill="#00a3dd" />
            <path d="M0 0H30L0 20Z" fill="#1eb53a" />
            <path d="M-2 21.33L32 -1.33" stroke="#fcd116" strokeWidth="8" />
            <path d="M-2 21.33L32 -1.33" stroke="#000" strokeWidth="5.4" />
          </svg>
          English
        </span>
        {user && <span className="shell-branch" title={branchTitle}><Building2 size={16} aria-hidden="true" /><span><span>Branch</span><br /><small>{branchLabel}</small></span></span>}
        {status !== 'authenticated' || !user ? (
          <div className="shell-session-state">
            {status === 'loading' ? 'Checking session' : status === 'unavailable' ? 'Session check failed' : null}
            {status !== 'loading' && <Link to="/access"><span className="shell-avatar"><UserRound size={17} aria-hidden="true" /></span>Staff sign in</Link>}
          </div>
        ) : null}
      </div>
    </header>
  );
}
