import { useState } from 'react';
import ShellLayout from './ShellLayout';
import './clients-preview.css';

type View = 'Clients' | 'Groups' | 'Documents';

const views: View[] = ['Clients', 'Groups', 'Documents'];
const columns: Record<View, string[]> = {
  Clients: ['Member ID', 'Full name', 'Type', 'Status', 'Reference number', 'Phone', 'Email'],
  Groups: ['Group name', 'Reference number', 'Branch', 'Members', 'Status'],
  Documents: ['Document type', 'Client or group', 'Uploaded', 'Status'],
};

export default function ClientsPreview() {
  const [view, setView] = useState<View>('Clients');
  const action = view === 'Clients' ? 'Add client' : view === 'Groups' ? 'Add group' : 'Upload document';

  return (
    <ShellLayout currentPath="/clients">
      <nav className="shell-breadcrumb" aria-label="Breadcrumb">
        <a href="/">Home</a>
        <span aria-hidden="true">&gt;</span>
        <span className="shell-breadcrumb-current">Clients and groups</span>
      </nav>
      <div className="shell-heading">
        <div>
          <p>Client management</p>
          <h1>{view}</h1>
          <p className="shell-heading-description">Manage client and group records and their documents.</p>
        </div>
        <button className="button-primary" type="button" disabled>{action}</button>
      </div>
      <div className="dashboard-notice clients-notice" role="status">
        <strong>Preview only.</strong>
        <p>Database connection is not available yet. No client information is displayed.</p>
      </div>
      <section className="shell-panel" aria-label={`${view} workspace`}>
        <div className="shell-panel-header">
          <h2>Client management</h2>
          <div className="panel-actions">
            <span className="panel-meta">Records</span>
          </div>
        </div>
        <nav className="shell-tabs" aria-label="Client management views">
          {views.map((item) => (
            <button key={item} type="button" aria-pressed={view === item} onClick={() => setView(item)}>
              {item}
            </button>
          ))}
        </nav>
        <div className="grid-toolbar">
          <div>
            <h2>{view} register</h2>
            <p>{view === 'Documents' ? 'KYC and supporting documents' : 'Search and manage records by branch'}</p>
          </div>
          <div className="grid-filters">
            <input className="input" aria-label="Search records" placeholder="Search records" disabled />
            <button type="button" className="button-secondary" disabled>Filters</button>
          </div>
        </div>
        <div className="grid-wrap">
          <table className="data-grid">
            <thead><tr>{columns[view].map((column) => <th key={column} scope="col">{column}</th>)}</tr></thead>
            <tbody><tr><td colSpan={columns[view].length}>
              <div className="grid-empty">
                <strong>Records are unavailable</strong>
                <p>This view will show authorized records once the backend is connected.</p>
              </div>
            </td></tr></tbody>
          </table>
        </div>
        <div className="grid-footer">No records loaded</div>
      </section>
    </ShellLayout>
  );
}
