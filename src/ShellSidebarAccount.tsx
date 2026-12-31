import { useState } from 'react';
import { CircleArrowRight, LogOut, Mail, Phone, UserRound, Users } from 'lucide-react';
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
import { Link, useRouter } from './routing/router';
import { useAuth } from './session/AuthProvider';
import { notify } from './ui/notify';

type Props = { collapsed: boolean };

export default function ShellSidebarAccount({ collapsed }: Props) {
  const { status, user, signOut } = useAuth();
  const { navigate } = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  const fullName = user?.name?.trim() || 'Account';
  const fullNameParts = fullName.split(/\s+/).filter(Boolean);
  const displayName = fullNameParts.length > 1
    ? `${fullNameParts[0]} ${fullNameParts[fullNameParts.length - 1]}`
    : fullName;
  const displayEmail = user?.email?.trim() || '';
  const displayPhone = user?.phoneNumber?.trim() || '';
  const nameParts = displayName.split(/\s+/).filter(Boolean);
  const initials = (nameParts.length > 1
    ? nameParts.slice(0, 2).map((part) => part[0] ?? '').join('')
    : (nameParts[0]?.slice(0, 2) || 'MF')).toLocaleUpperCase();

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    setSignOutError('');
    const result = await signOut();
    setSigningOut(false);
    if (result.ok) {
      navigate('/access', { replace: true });
      return;
    }
    setSignOutError(result.message);
    notify.error({ title: 'Could not sign out', message: result.message });
  }

  if (status !== 'authenticated' || !user) {
    return (
      <div className={`shell-sidebar-account${collapsed ? ' is-collapsed' : ''}`}>
        {status === 'loading' && !collapsed && <span className="shell-sidebar-session-status">Checking session</span>}
        {status !== 'loading' && (
          <Link className="shell-sidebar-sign-in" to="/access" title="Staff sign in" aria-label="Staff sign in">
            <span className="shell-sidebar-profile-avatar" aria-hidden="true"><UserRound size={17} aria-hidden="true" /></span>
            {!collapsed && <span>Staff sign in</span>}
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className={`shell-sidebar-account${collapsed ? ' is-collapsed' : ''}`}>
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            className="shell-sidebar-profile-trigger"
            title={displayName}
            aria-label={`Account menu for ${displayName}`}
          >
            <span className="shell-sidebar-profile-avatar" aria-hidden="true">
              <Avatar className="shell-sidebar-avatar-image">
                <AvatarFallback className="shell-profile-initials" data-initials={initials} />
              </Avatar>
              <span className="shell-sidebar-profile-status" aria-hidden="true" />
            </span>
            {!collapsed && <span className="shell-sidebar-profile-name">{displayName}</span>}
            {!collapsed && <CircleArrowRight className="shell-sidebar-profile-open" size={18} aria-hidden="true" />}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          side={collapsed ? 'right' : 'top'}
          align="start"
          sideOffset={8}
          className="shell-sidebar-profile-menu w-64"
        >
          <DropdownMenuLabel className="shell-profile-menu-contact">
            {displayEmail && <span><Mail size={16} aria-hidden="true" />{displayEmail}</span>}
            {displayPhone && <span><Phone size={16} aria-hidden="true" />{displayPhone}</span>}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => navigate('/settings/account')}><UserRound size={16} aria-hidden="true" />Profile</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => navigate('/account/groups')}><Users size={16} aria-hidden="true" />My Groups</DropdownMenuItem>
          {signOutError && <div className="shell-profile-signout-error" role="alert">{signOutError}</div>}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={(event) => { event.preventDefault(); void handleSignOut(); }} disabled={signingOut}>
            <LogOut size={16} aria-hidden="true" />{signingOut ? 'Signing out...' : 'Log out'}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
