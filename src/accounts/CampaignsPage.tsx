import '../accounts/loan-applications.css';

export default function CampaignsPage() {
  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>Campaigns</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label="Campaigns">
        <div className="shell-panel-header">
          <h2 id="campaigns-title">Campaigns</h2>
        </div>
        <div style={{ padding: 'var(--space-4)' }}>
          <h2 style={{ fontSize: 'var(--font-size-base)', fontWeight: 600, marginBottom: 'var(--space-2)' }}>Recommended campaigns</h2>
          <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)', marginBottom: 'var(--space-4)' }}>Marketing campaigns published by Wakandi ops that you can launch for your cooperative.</p>
          <div style={{ textAlign: 'center', padding: 'var(--space-4)' }}>
            <h3 style={{ fontSize: 'var(--font-size-base)', fontWeight: 600, marginBottom: 'var(--space-2)' }}>No campaigns available</h3>
            <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)' }}>There are no published campaigns for your cooperative yet. Check back later or contact ops.</p>
          </div>
        </div>
      </section>
    </>
  );
}