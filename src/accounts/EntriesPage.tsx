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
  const [selectedEntry, setSelectedEntry] = useState<string | null>(null);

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
              <option value="JOURNAL">Journal</option>
              <option value="PAYMENT">Payment</option>
              <option value="RECEIPT">Receipt</option>
              <option value="CONTRA">Contra</option>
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

      {selectedEntry && (
        <dialog className="loan-application-dialog" open>
          <div className="loan-application-header">
            <h2>Entry Details - {selectedEntry}</h2>
            <button type="button" className="loan-application-close" onClick={() => setSelectedEntry(null)} aria-label="Close" title="Close">&times;</button>
          </div>
          <div className="loan-application-body">
            <div className="client-detail-section">
              <h3>Entry information</h3>
              <dl>
                <dt>Entry number</dt><dd>{selectedEntry}</dd>
                <dt>Date</dt><dd>03-Nov-2026</dd>
                <dt>Entry type</dt><dd>Receipt</dd>
                <dt>Status</dt><dd>posted</dd>
              </dl>
            </div>
            <div className="client-detail-section" style={{ marginTop: 'var(--space-3)' }}>
              <h3>Ledger entries</h3>
              <div className="loan-applications-table-wrap">
                <table className="loan-applications-table">
                  <thead>
                    <tr>
                      <th scope="col">Dr/Cr</th>
                      <th scope="col">Code</th>
                      <th scope="col">Ledger</th>
                      <th scope="col">Debit Amount (TSh)</th>
                      <th scope="col">Credit Amount (TSh)</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Cr</td><td>1205</td><td>STAFF LOAN</td><td>—</td><td>149,794.18</td>
                    </tr>
                    <tr>
                      <td>Cr</td><td>1505</td><td>Interest Receivable</td><td>—</td><td>12,183.44</td>
                    </tr>
                    <tr>
                      <td>Cr</td><td>4005</td><td>INTEREST INCOME ON STAFF LOAN</td><td>—</td><td>5,242.80</td>
                    </tr>
                    <tr>
                      <td>Dr</td><td>1005</td><td>BANK NMB</td><td>167,220.42</td><td>—</td>
                    </tr>
                    <tr>
                      <td colSpan={3} style={{ fontWeight: 600 }}>Total</td>
                      <td style={{ fontWeight: 600 }}>Dr 167,220.42</td>
                      <td style={{ fontWeight: 600 }}>Cr 167,220.42</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
            <div className="client-detail-section" style={{ marginTop: 'var(--space-3)' }}>
              <dl>
                <dt>Narration</dt><dd>ATILIO OBADIA MTOKOMA [953230000113] | Teller - Bank - Repayment</dd>
                <dt>Comment</dt><dd>Being Loan repayments for the Month of November</dd>
              </dl>
            </div>
          </div>
        </dialog>
      )}
    </>
  );
}