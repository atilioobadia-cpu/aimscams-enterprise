import { useState } from 'react';
import { Building2, Camera, CheckCircle2, ChevronDown, LogOut, Mail, Menu, Phone, Search, UserRound, Users } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useRouter } from './routing/router';
import { useAuth } from './session/AuthProvider';
import { UserAvatar } from './ui/UserAvatar';
import { ProfilePhotoModal } from './ui/ProfilePhotoModal';
import { notify } from './ui/notify';

type Props = {
  collapsed: boolean;
  searchValue: string;
  onSearchChange: (value: string) => void;
  onToggleSidebar: () => void;
};

export default function ShellHeader({ collapsed, searchValue, onSearchChange, onToggleSidebar }: Props) {
  const { status, user, signOut, refresh } = useAuth();
  const { navigate } = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const [photoModalOpen, setPhotoModalOpen] = useState(false);

  const fullName = user?.name?.trim() || 'Account';
  const parts = fullName.split(/\s+/).filter(Boolean);
  const displayName = parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1]}` : fullName;
  const branchLabel = user?.branchNames?.[0] || (user?.hasAccessToAllBranches ? 'All Branches' : 'Main Branch');

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    const result = await signOut();
    setSigningOut(false);
    if (result.ok) {
      navigate('/access', { replace: true });
      return;
    }
    notify.error({ title: 'Could not sign out', message: result.message });
  }

  return (
    <>
      <header className="shell-header">
        <div className="shell-header-start">
          <button
            type="button"
            className="shell-header-nav-toggle"
            aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
            aria-expanded={!collapsed}
            aria-controls="shell-navigation"
            onClick={onToggleSidebar}
          >
            <Menu size={19} strokeWidth={1.8} aria-hidden="true" />
          </button>
        </div>
        <label className="shell-header-search">
          <Search size={17} strokeWidth={1.7} aria-hidden="true" />
          <input aria-label="Search navigation" placeholder="Search" value={searchValue} onChange={(event) => onSearchChange(event.target.value)} />
        </label>
        {status === 'authenticated' && user && (
          <div className="shell-header-controls">
            <div className="shell-header-branch" title={branchLabel}>
              <Building2 className="shell-header-branch-icon" size={17} strokeWidth={1.7} aria-hidden="true" />
              <div className="shell-header-branch-meta">
                <span className="shell-header-branch-name">{branchLabel}</span>
                <span className="shell-header-branch-status">
                  <CheckCircle2 size={11} strokeWidth={2.2} aria-hidden="true" />
                  Open
                </span>
              </div>
            </div>
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="shell-header-profile-trigger"
                  aria-label={`Header account menu for ${displayName}`}
                >
                  <UserAvatar
                    name={displayName}
                    email={user.email}
                    avatarUrl={user.avatarUrl}
                    size={32}
                    className="shell-header-avatar"
                  />
                  <span className="shell-header-profile-name">{displayName}</span>
                  <ChevronDown className="shell-header-profile-chevron" size={15} aria-hidden="true" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" sideOffset={8} className="shell-sidebar-profile-menu w-64">
                <DropdownMenuLabel className="shell-profile-menu-contact">
                  {user.email && <span><Mail size={15} aria-hidden="true" />{user.email}</span>}
                  {user.phoneNumber && <span><Phone size={15} aria-hidden="true" />{user.phoneNumber}</span>}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => setPhotoModalOpen(true)}>
                  <Camera size={15} aria-hidden="true" />
                  {user.avatarUrl ? 'Change profile photo' : 'Upload profile photo'}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => navigate('/settings/account')}>
                  <UserRound size={15} aria-hidden="true" />
                  Profile
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => navigate('/account/groups')}>
                  <Users size={15} aria-hidden="true" />
                  My Groups
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={(event) => { event.preventDefault(); void handleSignOut(); }} disabled={signingOut}>
                  <LogOut size={15} aria-hidden="true" />
                  {signingOut ? 'Signing out…' : 'Log out'}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </header>

      {status === 'authenticated' && user && (
        <ProfilePhotoModal
          open={photoModalOpen}
          onClose={() => setPhotoModalOpen(false)}
          currentAvatarUrl={user.avatarUrl}
          displayName={displayName}
          email={user.email}
          onUpdated={() => refresh()}
        />
      )}
    </>
  );
}
