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
  const [navigationSearch, setNavigationSearch] = useState('');
  const { signOut } = useAuth();
  const { navigate } = useRouter();

  useEffect(() => {
    const media = window.matchMedia('(max-width: 900px)');
    const sync = () => {
      setMobile(media.matches);
      setCollapsed(media.matches ? true : false);
    };
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  const handleIdleTimeout = useCallback(() => {
    void signOut().then(() => navigate('/access', { replace: true }));
  }, [signOut, navigate]);
  useSessionState(handleIdleTimeout);

  return (
    <div className={`shell-preview${mobile && !collapsed ? ' shell-mobile-nav-open' : ''}`}>
      <a href="#shell-main-content" className="skip-to-content" style={{ position: 'absolute', left: '-9999px', top: 'auto', width: '1px', height: '1px', overflow: 'hidden', zIndex: 9999 }} onFocus={(e) => { e.currentTarget.style.left = '8px'; e.currentTarget.style.top = '8px'; e.currentTarget.style.width = 'auto'; e.currentTarget.style.height = 'auto'; }} onBlur={(e) => { e.currentTarget.style.left = '-9999px'; e.currentTarget.style.top = 'auto'; e.currentTarget.style.width = '1px'; e.currentTarget.style.height = '1px'; }}>
        Skip to main content
      </a>
      <div className="shell-layout">
        {mobile && !collapsed && <button type="button" className="shell-nav-overlay" aria-label="Close navigation" onClick={() => setCollapsed(true)} />}
        <ShellSidebar
          collapsed={collapsed}
          currentPath={currentPath}
          searchValue={navigationSearch}
          onToggle={() => setCollapsed((current) => !current)}
          onNavigate={() => { if (mobile) setCollapsed(true); }}
        />
        <div className="shell-main-column">
          <ShellHeader
            collapsed={collapsed}
            searchValue={navigationSearch}
            onSearchChange={setNavigationSearch}
            onToggleSidebar={() => setCollapsed((current) => !current)}
          />
          <main id="shell-main-content" className="shell-main">{children}</main>
          <footer className="shell-footer" style={{ padding: '8px 16px', fontSize: '11px', color: 'var(--text-muted, #6b7280)', borderTop: '1px solid var(--border, #e5e7eb)', textAlign: 'center' }}>
            <span>© {new Date().getFullYear()} AIMSCAMS Enterprise. Registered SACCOS/MFI. </span>
            <span>Licence: BOT/XXX/XXXX. Registration No: XXXXXXXX. </span>
            <a href="/privacy-policy" style={{ color: 'inherit', textDecoration: 'underline', margin: '0 4px' }}>Privacy Policy</a>
            <span>|</span>
            <a href="/terms-of-service" style={{ color: 'inherit', textDecoration: 'underline', margin: '0 4px' }}>Terms of Service</a>
            <span>|</span>
            <a href="/refund-policy" style={{ color: 'inherit', textDecoration: 'underline', margin: '0 4px' }}>Refund Policy</a>
          </footer>
        </div>
      </div>
    </div>
  );
}




