import StaffAccess from './StaffAccess';
import ClientsPreview from './ClientsPreview';
import DashboardPreview from './DashboardPreview';
import logo from './assets/mfsl_logo.png';

export default function App() {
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
    <div className="page">
      <header className="site-header">
        <img src={logo} alt="MFSL" className="brand-logo" />
        <span className="environment">Development</span>
      </header>

      <main className="content">
        <div className="heading-block">
          <p className="eyebrow">Independent project</p>
          <h1>Frontend foundation</h1>
          <p className="introduction">
            The frontend is ready for the next stage of development.
          </p>
        </div>

        <section className="notice" aria-labelledby="status-heading">
          <span className="status-mark" aria-hidden="true" />
          <div>
            <h2 id="status-heading">A clear starting point</h2>
            <p>
              No customer or financial data is shown here. Business features will
              be added after their requirements and controls are confirmed.
            </p>
          </div>
        </section>
        <p><a href="/access">Preview staff sign in</a></p>
        <p><a href="/dashboard">Preview application shell</a></p>
        <p><a href="/clients">Preview client management</a></p>
      </main>

      <footer className="site-footer">
        <span>AIMSCAMS Enterprise</span>
        <span>Frontend setup</span>
      </footer>
    </div>
  );
}
