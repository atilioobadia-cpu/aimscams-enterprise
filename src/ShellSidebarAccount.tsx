import { useState } from 'react';
import { Camera, CircleArrowRight, LogOut, Mail, Phone, UserRound, Users } from 'lucide-react';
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
import { UserAvatar } from './ui/UserAvatar';
import { ProfilePhotoModal } from './ui/ProfilePhotoModal';
import { notify } from './ui/notify';

type Props = { collapsed: boolean };

export default function ShellSidebarAccount({ collapsed }: Props) {
  const { status, user, signOut, refresh } = useAuth();
  const { navigate } = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const fullName = user?.name?.trim() || 'Account';
  const fullNameParts = fullName.split(/\s+/).filter(Boolean);
  const displayName = fullNameParts.length > 1
    ? `${fullNameParts[0]} ${fullNameParts[fullNameParts.length - 1]}`
    : fullName;
  const displayEmail = user?.email?.trim() || '';
  const displayPhone = user?.phoneNumber?.trim() || '';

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
    <>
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
                <UserAvatar
                  name={displayName}
                  email={displayEmail}
                  avatarUrl={user.avatarUrl}
                  size={32}
                  className="shell-sidebar-avatar-image"
                />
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
            <DropdownMenuItem onSelect={() => setPhotoModalOpen(true)}>
              <Camera size={16} aria-hidden="true" />
              {user.avatarUrl ? 'Change profile photo' : 'Upload profile photo'}
            </DropdownMenuItem>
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

      <ProfilePhotoModal
        open={photoModalOpen}
        onClose={() => setPhotoModalOpen(false)}
        currentAvatarUrl={user.avatarUrl}
        displayName={displayName}
        email={displayEmail}
        onUpdated={() => refresh()}
      />
    </>
  );
}
