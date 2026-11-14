import { useState } from 'react';
import './clients-preview.css';
import logo from './assets/mfsl_logo.png';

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
    <div className="workspace">
      <header className="workspace-header">
        <a href="/" className="workspace-brand"><img src={logo} alt="MFSL" className="workspace-logo" /></a>
        <span className="workspace-environment">Development preview</span>
      </header>
      <div className="workspace-layout">
        <aside className="workspace-sidebar">
          <div className="sidebar-title">Workspace</div>
          <div className="sidebar-selected"><span aria-hidden="true">▦</span> Clients and groups</div>
          <a href="/access">Staff sign in</a>
        </aside>
        <main className="workspace-main">
          <p className="workspace-breadcrumb">Workspace <span aria-hidden="true">›</span> Clients and groups</p>
          <div className="workspace-title">
            <div>
              <p className="workspace-overline">Client management</p>
              <h1>{view}</h1>
              <p>Manage client and group records and their documents.</p>
            </div>
            <button className="workspace-primary" type="button" disabled>{action}</button>
          </div>
          <div className="workspace-notice" role="status">
            <strong>Preview only.</strong> Database connection is not available yet. No client information is displayed.
          </div>
          <section className="workspace-panel" aria-label={`${view} workspace`}>
            <div className="workspace-panel-heading">
              <strong>Client management</strong>
              <span>Records</span>
            </div>
            <nav className="workspace-tabs" aria-label="Client management views">
              {views.map((item) => (
                <button key={item} type="button" aria-pressed={view === item} onClick={() => setView(item)}>
                  {item}
                </button>
              ))}
            </nav>
            <div className="workspace-toolbar">
              <div>
                <h2>{view} register</h2>
                <p>{view === 'Documents' ? 'KYC and supporting documents' : 'Search and manage records by branch'}</p>
              </div>
              <div className="workspace-filters">
                <input aria-label="Search records" placeholder="Search records" disabled />
                <button type="button" disabled>Filters</button>
              </div>
            </div>
            <div className="workspace-table-wrap">
              <table>
                <thead><tr>{columns[view].map((column) => <th key={column} scope="col">{column}</th>)}</tr></thead>
                <tbody><tr><td colSpan={columns[view].length}>
                  <div className="workspace-empty">
                    <span aria-hidden="true">▤</span>
                    <strong>Records are unavailable</strong>
                    <p>This view will show authorized records once the backend is connected.</p>
                  </div>
                </td></tr></tbody>
              </table>
            </div>
            <div className="workspace-table-footer">No records loaded</div>
          </section>
        </main>
      </div>
    </div>
  );
}
