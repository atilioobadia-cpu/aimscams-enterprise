import StaffAccess from './StaffAccess';
import ClientsPreview from './ClientsPreview';
import DashboardPreview from './DashboardPreview';
import ShellLayout from './ShellLayout';
import { useEffect, useState } from 'react';

export default function App() {
  const [path, setPath] = useState(window.location.pathname);

  useEffect(() => {
    const syncPath = () => setPath(window.location.pathname);
    window.addEventListener('popstate', syncPath);
    return () => window.removeEventListener('popstate', syncPath);
  }, []);

  useEffect(() => {
    function navigate(event: MouseEvent) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest('a');
    if (!link || link.target || link.hasAttribute('download')) return;
    const url = new URL(link.href);
    if (url.origin !== window.location.origin || !['/dashboard', '/clients'].includes(url.pathname) || url.search || url.hash) return;
    event.preventDefault();
    if (window.location.pathname !== url.pathname) {
      window.history.pushState(null, '', url.pathname);
      setPath(url.pathname);
    }
    }
    document.addEventListener('click', navigate);
    return () => document.removeEventListener('click', navigate);
  }, []);

  if (path !== '/dashboard' && path !== '/clients') return <StaffAccess />;

  return (
    <ShellLayout currentPath={path}>
      {path === '/dashboard' ? <DashboardPreview /> : <ClientsPreview />}
    </ShellLayout>
  );
}
