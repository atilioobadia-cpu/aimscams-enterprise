import { useState, type ReactNode } from 'react';
import ShellHeader from './ShellHeader';
import ShellSidebar from './ShellSidebar';
import SessionLockOverlay from './SessionLockOverlay';
import { useSessionState } from './useSessionState';
import { useRouter } from './routing/router';
import { useAuth } from './session/AuthProvider';
import './dashboard-preview.css';

type ShellLayoutProps = {
  currentPath: string;
  children: ReactNode;
};

export default function ShellLayout({ currentPath, children }: ShellLayoutProps) {
  const [collapsed, setCollapsed] = useState(() => window.matchMedia('(max-width: 600px)').matches);
  const { state } = useSessionState();
  const { signOut } = useAuth();
  const { navigate } = useRouter();

  async function handleUnlock(password: string) {
    const res = await fetch('/api/auth/session/unlock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ password }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data?.message ?? 'Unlock failed.');
    }
    window.location.reload();
  }

  async function handleLogout() {
    await signOut();
    navigate('/access', { replace: true });
  }

  const locked = state === 'Locked' || state === 'ReauthenticationRequired';

  return (
    <div className="shell-preview">
      <ShellHeader />
      <div className="shell-layout">
        <ShellSidebar
          collapsed={collapsed}
          currentPath={currentPath}
          onToggle={() => setCollapsed((current) => !current)}
        />
        <main className="shell-main">{children}</main>
      </div>
      {locked && (
        <SessionLockOverlay
          state={state as 'Locked' | 'ReauthenticationRequired'}
          onUnlock={handleUnlock}
          onLogout={handleLogout}
        />
      )}
    </div>
  );
}
