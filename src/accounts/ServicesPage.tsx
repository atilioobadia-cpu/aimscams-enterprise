import '../accounts/loan-applications.css';

export default function ServicesPage() {
  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>Services</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label="Services">
        <div className="shell-panel-header">
          <h2 id="services-title">Services</h2>
        </div>
        <div style={{ padding: 'var(--space-4)', textAlign: 'center', color: 'var(--color-text-muted)' }}>
          No data available
        </div>
      </section>
    </>
  );
}