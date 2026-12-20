import { useState } from 'react';
import { Building2, ChevronDown, LogOut, UserRound } from 'lucide-react';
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
  const showEmail = displayEmail && displayEmail.toLowerCase() !== displayName.toLowerCase();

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
                <Avatar className="h-7 w-7 border border-[#cfe3ef]">
                  <AvatarFallback className="bg-[#e8f2f8] text-[#087bb5] text-[11px]"><UserRound size={15} aria-hidden="true" /></AvatarFallback>
                </Avatar>
                <span className="max-w-[180px] truncate text-[13px] font-medium text-slate-700">{displayName}</span>
                <ChevronDown size={14} aria-hidden="true" className="text-slate-500" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={8} className="w-64 rounded-lg border border-slate-200 bg-white p-1 text-slate-800 shadow-lg">
              <DropdownMenuLabel className="px-3 py-2 font-normal">
                <div className="flex flex-col gap-1">
                  <span className="text-sm font-medium text-slate-800">{displayName}</span>
                  {showEmail && <span className="text-xs text-slate-500 break-all">{displayEmail}</span>}
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator className="bg-slate-200" />
              <DropdownMenuItem disabled className="px-3 py-2 text-sm text-slate-500">My groups</DropdownMenuItem>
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
