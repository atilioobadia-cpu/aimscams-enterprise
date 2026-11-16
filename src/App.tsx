import { useEffect, useState } from 'react';
import StaffAccess from './StaffAccess';
import ClientsPreview from './ClientsPreview';
import DashboardPreview from './DashboardPreview';
import ShellLayout from './ShellLayout';

export default function App() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);

  useEffect(() => {
    fetch('/api/auth/me', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setAuthenticated(Boolean(data?.authenticated)))
      .catch(() => setAuthenticated(false));
  }, []);

  if (authenticated === null) {
    return null;
  }

  if (!authenticated) {
    return <StaffAccess />;
  }

  if (window.location.pathname === '/dashboard') {
    return <DashboardPreview />;
  }
  if (window.location.pathname === '/clients') {
    return <ClientsPreview />;
  }
  if (window.location.pathname === '/access') {
    return <StaffAccess />;
  }

  return (
    <ShellLayout currentPath="/">
      <nav className="shell-breadcrumb" aria-label="Breadcrumb">
        <a href="/">Home</a>
      </nav>
      <div className="shell-heading">
        <div>
          <p>Independent project</p>
          <h1>Frontend foundation</h1>
        </div>
        <span>Development</span>
      </div>
      <section className="shell-panel home-panel" aria-labelledby="status-heading">
        <div className="shell-panel-header">
          <h2 id="status-heading">Project status</h2>
        </div>
        <div className="home-body">
          <p className="home-intro">The frontend is ready for the next stage of development.</p>
          <div className="home-notice">
            <strong>A clear starting point</strong>
            <p>
              No customer or financial data is shown here. Business features will
              be added after their requirements and controls are confirmed.
            </p>
          </div>
          <ul className="home-links">
            <li><a href="/access">Preview staff sign in</a></li>
            <li><a href="/dashboard">Preview application shell</a></li>
            <li><a href="/clients">Preview client management</a></li>
          </ul>
        </div>
      </section>
    </ShellLayout>
  );
}
