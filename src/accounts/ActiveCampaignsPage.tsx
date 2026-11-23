import { useState } from 'react';
import '../accounts/loan-applications.css';

export default function ActiveCampaignsPage() {
  const [statusFilter, setStatusFilter] = useState('All statuses');

  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>Active campaigns</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label="Active campaigns">
        <div className="shell-panel-header">
          <h2 id="active-campaigns-title">Active Campaigns</h2>
        </div>
        <div style={{ padding: 'var(--space-4)' }}>
          <h2 style={{ fontSize: 'var(--font-size-base)', fontWeight: 600, marginBottom: 'var(--space-2)' }}>Running campaigns</h2>
          <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)', marginBottom: 'var(--space-3)' }}>Campaigns your cooperative has launched. Click one to view details, analytics, or pause it.</p>
          <div style={{ marginBottom: 'var(--space-3)' }}>
            <label>Status
              <select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); }}>
                <option value="All statuses">All statuses</option>
                <option value="Scheduled">Scheduled</option>
                <option value="Active">Active</option>
                <option value="Paused">Paused</option>
                <option value="Cancelled">Cancelled</option>
                <option value="Completed">Completed</option>
              </select>
            </label>
          </div>
          <div style={{ textAlign: 'center', padding: 'var(--space-4)' }}>
            <h3 style={{ fontSize: 'var(--font-size-base)', fontWeight: 600, marginBottom: 'var(--space-2)' }}>No campaigns running yet</h3>
            <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)' }}>Launch your first campaign from the Recommended Campaigns section below.</p>
          </div>
        </div>
      </section>
    </>
  );
}