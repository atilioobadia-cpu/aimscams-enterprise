import { useState } from 'react';
import { Building2, ChevronDown, LogOut, Mail, Phone, UserRound, Users } from 'lucide-react';
import logo from './assets/mfsl_logo_systm.png';
import { Link, useRouter } from './routing/router';
import { useAuth } from './session/AuthProvider';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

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

  const displayName = user?.name?.trim() || 'Account';
  const displayEmail = user?.email?.trim() || '';
  const displayPhone = user?.phoneNumber?.trim() || '';
  const nameParts = displayName.split(/\s+/).filter(Boolean);
  const initials = nameParts.length > 1
    ? nameParts.slice(0, 2).map((part) => part[0]?.toUpperCase()).join('')
    : (nameParts[0]?.slice(0, 2).toUpperCase() || 'MF');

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
        {status === 'authenticated' && user ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="shell-profile-trigger h-9 px-2 gap-2 rounded-md hover:bg-slate-100">
                <Avatar className="h-8 w-8 border-0">
                  <AvatarFallback className="shell-profile-initials text-[12px]">{initials}</AvatarFallback>
                </Avatar>
                <span className="max-w-[180px] truncate text-[13px] font-medium text-[var(--color-text)]">{displayName}</span>
                <ChevronDown size={14} aria-hidden="true" className="text-[var(--color-text-muted)]" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={8} className="w-64 rounded-lg border border-slate-200 bg-white p-1 text-[var(--color-text)] shadow-lg">
              <DropdownMenuLabel className="shell-profile-menu-contact px-3 py-2 font-normal">
                {displayEmail && <span><Mail size={16} aria-hidden="true" />{displayEmail}</span>}
                {displayPhone && <span><Phone size={16} aria-hidden="true" />{displayPhone}</span>}
              </DropdownMenuLabel>
              <DropdownMenuSeparator className="bg-slate-200" />
              <DropdownMenuItem onSelect={() => navigate('/settings/account')} className="px-3 py-2 text-sm cursor-pointer"><UserRound size={16} aria-hidden="true" />Profile</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => navigate('/account/groups')} className="px-3 py-2 text-sm cursor-pointer"><Users size={16} aria-hidden="true" />My Groups</DropdownMenuItem>
              {signOutError && <div className="px-3 py-2 text-xs text-red-600" role="alert">{signOutError}</div>}
              <DropdownMenuSeparator className="bg-slate-200" />
              <DropdownMenuItem onSelect={(e) => { e.preventDefault(); void handleSignOut(); }} disabled={signingOut} className="px-3 py-2 text-sm cursor-pointer">
                <LogOut size={15} aria-hidden="true" />{signingOut ? 'Signing out...' : 'Log out'}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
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

