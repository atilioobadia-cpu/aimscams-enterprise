import { useState } from 'react';
import { TableColumnsSplit } from 'lucide-react';
import '../accounts/loan-applications.css';

const ALL_COLUMNS = ['Request by User', 'Request Type', 'Amount', 'Current Assignee', 'Approved by', 'Request Status', 'Approval Date', 'Created Date', 'Actions'] as const;

export default function RequestsPage() {
  const [tab, setTab] = useState<'assigned' | 'active' | 'all'>('assigned');
  const [search, setSearch] = useState('');
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(new Set(ALL_COLUMNS));
  const [showStatusDialog, setShowStatusDialog] = useState(false);

  function toggleColumn(column: string) {
    setVisibleColumns((prev) => {
      const next = new Set(prev);
      if (next.has(column)) next.delete(column); else next.add(column);
      return next;
    });
  }

  const colVisible = (name: string) => visibleColumns.has(name);

  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>Requests</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label="Requests">
        <div className="shell-panel-header">
          <h2 id="requests-title">Requests</h2>
        </div>

        {/* KPI cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 'var(--space-3)', padding: 'var(--space-3) var(--space-4)' }}>
          {[
            { label: 'Total Requests', value: '0' },
            { label: 'Pending Requests', value: '0' },
            { label: 'Approved Requests', value: '0' },
            { label: 'Rejected Requests', value: '0' },
            { label: 'Cancelled Requests', value: '0' },
          ].map((kpi) => (
            <div key={kpi.label} style={{ border: '1px solid #777', padding: 'var(--space-3)', textAlign: 'center' }}>
              <div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)', marginBottom: 'var(--space-1)' }}>{kpi.label}</div>
              <div style={{ fontSize: 'var(--font-size-large, 1.5rem)', fontWeight: 700 }}>{kpi.value}</div>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-3)', flexWrap: 'wrap', padding: '0 var(--space-4)' }}>
          {(['assigned', 'active', 'all'] as const).map((t) => (
            <button key={t} type="button" className={tab === t ? 'button-primary' : 'button-secondary'} onClick={() => setTab(t)}>
              {t === 'assigned' ? 'Assigned Requests' : t === 'active' ? 'Active Requests' : 'All Requests'}
            </button>
          ))}
        </div>

        {tab === 'assigned' && (
          <>
            <div className="clients-filters" style={{ marginBottom: 'var(--space-3)' }}>
              <label>Search
                <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); }} />
              </label>
              <button type="button" className="button-secondary" onClick={() => setShowStatusDialog(true)}>Request Status</button>
              <button type="button" className="button-secondary" aria-label="Clear Request Status filter" title="Clear">✕</button>
              <select defaultValue="Add Filters">
                <option value="Add Filters">Add Filters</option>
              </select>
              <button type="button" className="button-secondary" aria-label="More options" title="More">⋯</button>
              <button type="button" onClick={() => { setSearch(''); }}>Clear filters</button>
              <button type="button" className="button-secondary" onClick={() => setShowColumnMenu((v) => !v)} aria-label="Show or hide columns" title="Columns">
                <TableColumnsSplit size={16} aria-hidden="true" />
              </button>
            </div>
            {showColumnMenu && (
              <div className="clients-column-menu">
                {ALL_COLUMNS.map((column) => (
                  <label key={column} className="clients-column-option">
                    <input type="checkbox" checked={visibleColumns.has(column)} onChange={() => toggleColumn(column)} />
                    {column}
                  </label>
                ))}
              </div>
            )}
            <div className="loan-applications-table-wrap">
              <table className="loan-applications-table">
                <thead>
                  <tr>
                    <th scope="col" className="ui-serial-number">S/N</th>
                {ALL_COLUMNS.map((col) => (
                      colVisible(col) && <th key={col} scope="col">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan={ALL_COLUMNS.length + 1} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No data available</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </>
        )}

        {tab === 'active' && (
          <div style={{ padding: 'var(--space-4)', textAlign: 'center', color: 'var(--color-text-muted)' }}>No data available</div>
        )}

        {tab === 'all' && (
          <div style={{ padding: 'var(--space-4)', textAlign: 'center', color: 'var(--color-text-muted)' }}>No data available</div>
        )}
      </section>

      {showStatusDialog && (
        <dialog className="loan-application-dialog" open>
          <div className="loan-application-header">
            <h2>Request Status</h2>
            <button type="button" className="loan-application-close" onClick={() => setShowStatusDialog(false)} aria-label="Close" title="Close">&times;</button>
          </div>
          <div className="loan-application-body">
            <form>
              <fieldset className="loan-application-fields">
                <legend>Request status filter</legend>
                <label>Condition
                  <select><option value="Is">Is</option></select>
                </label>
                <label>Value
                  <select><option value="Pending">Pending</option></select>
                </label>
              </fieldset>
              <div className="loan-application-actions">
                <button type="button" className="button-secondary" disabled>Clear</button>
                <button type="button" className="button-primary" disabled>Apply</button>
              </div>
            </form>
          </div>
        </dialog>
      )}
    </>
  );
}