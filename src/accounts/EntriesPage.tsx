import { useState } from 'react';
import { TableColumnsSplit } from 'lucide-react';
import '../accounts/loan-applications.css';

const ALL_COLUMNS = ['Date', 'Entry ID', 'Details', 'Entry Type', 'Status', 'Ledger Code', 'Ledger Name', 'Debit (TSh)', 'Credit (TSh)', 'Actions'] as const;

export default function EntriesPage() {
  const [search, setSearch] = useState('');
  const [entryTypeFilter, setEntryTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [archivedFilter, setArchivedFilter] = useState('');
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(new Set(ALL_COLUMNS));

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
          <h1>Entries</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label="Entries">
        <div className="shell-panel-header">
          <h2 id="entries-title">Entries</h2>
          <div className="panel-actions">
            <button type="button" className="button-secondary">Download</button>
          </div>
        </div>
        <div className="clients-filters" style={{ marginBottom: 'var(--space-3)' }}>
          <label>Search loaded entries
            <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); }} />
          </label>
          <label>Entry type
            <select value={entryTypeFilter} onChange={(event) => { setEntryTypeFilter(event.target.value); }}>
              <option value="">All types</option>
            </select>
          </label>
          <label>Status
            <select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); }}>
              <option value="">All statuses</option>
            </select>
          </label>
          <label>Archived
            <select value={archivedFilter} onChange={(event) => { setArchivedFilter(event.target.value); }}>
              <option value="">All</option>
              <option value="yes">Archived</option>
              <option value="no">Not archived</option>
            </select>
          </label>
          <button type="button" onClick={() => { setSearch(''); setEntryTypeFilter(''); setStatusFilter(''); setArchivedFilter(''); }}>Clear filters</button>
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
                {ALL_COLUMNS.map((col) => (
                  colVisible(col) && <th key={col} scope="col">{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td colSpan={ALL_COLUMNS.length} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No accounting entries match the filters.</td>
              </tr>
            </tbody>
          </table>
          <nav className="grid-footer ui-pagination" aria-label="Entries pages">
            <div className="ui-page-size">
              <span role="status">0 of 0 entries</span>
            </div>
            <div className="ui-pagination-controls">
              <button type="button" aria-label="Previous page" disabled>Previous</button>
              <span>Page 1 of 1</span>
              <button type="button" aria-label="Next page" disabled>Next</button>
            </div>
          </nav>
        </div>
      </section>
    </>
  );
}