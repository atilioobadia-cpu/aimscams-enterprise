import { useCallback, useEffect, useState, type ReactNode } from 'react';
import ShellHeader from './ShellHeader';
import ShellSidebar from './ShellSidebar';
import { useSessionState } from './useSessionState';
import { useRouter } from './routing/router';
import { useAuth } from './session/AuthProvider';
import './dashboard-preview.css';

type ShellLayoutProps = {
  currentPath: string;
  children: ReactNode;
};

export default function ShellLayout({ currentPath, children }: ShellLayoutProps) {
  const [collapsed, setCollapsed] = useState(() => window.matchMedia('(max-width: 900px)').matches);
  const [mobile, setMobile] = useState(() => window.matchMedia('(max-width: 900px)').matches);
  const { signOut } = useAuth();
  const { navigate } = useRouter();

  useEffect(() => {
    const media = window.matchMedia('(max-width: 900px)');
    const sync = () => {
      setMobile(media.matches);
      setCollapsed(media.matches ? true : false);
    };
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (mobile) setCollapsed(true);
  }, [currentPath, mobile]);

  const handleIdleTimeout = useCallback(() => {
    void signOut().then(() => navigate('/access', { replace: true }));
  }, [signOut, navigate]);
  useSessionState(handleIdleTimeout);

  return (
    <div className={`shell-preview${mobile && !collapsed ? ' shell-mobile-nav-open' : ''}`}>
      <ShellHeader />
      <div className="shell-layout">
        {mobile && !collapsed && <button type="button" className="shell-nav-overlay" aria-label="Close navigation" onClick={() => setCollapsed(true)} />}
        {mobile && collapsed && (
          <button
            type="button"
            className="shell-mobile-nav-toggle"
            aria-label="Expand navigation"
            aria-expanded={false}
            aria-controls="shell-navigation"
            onClick={() => setCollapsed(false)}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
          </button>
        )}
        <ShellSidebar
          collapsed={collapsed}
          currentPath={currentPath}
          onToggle={() => setCollapsed((current) => !current)}
        />
        <main className="shell-main">{children}</main>
      </div>
    </div>
  );
}




