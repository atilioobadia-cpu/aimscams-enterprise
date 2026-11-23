import { useState } from 'react';
import { TableColumnsSplit } from 'lucide-react';
import { DatePicker } from '../ui/DatePicker';
import '../accounts/loan-applications.css';

const ALL_COLUMNS = ['Date', 'Session Date', 'Member Name', 'Transaction Number', 'Account Number', 'Type', 'Amount (TSh minor units)', 'Transaction Status', 'Transaction Reference ID', 'Product Name', 'Source', 'Comment', 'User', 'Actions'] as const;

export default function AllTransactionsPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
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
          <h1>All transactions</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label="All transactions">
        <div className="shell-panel-header">
          <h2 id="all-transactions-title">All transactions</h2>
          <div className="panel-actions">
          </div>
        </div>
        <div style={{ display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-3)', flexWrap: 'wrap', padding: 'var(--space-3) var(--space-4)' }}>
        </div>
        <div className="clients-filters" style={{ marginBottom: 'var(--space-3)' }}>
          <label>Search loaded transactions
            <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); }} />
          </label>
          <label>Status
            <select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); }}>
              <option value="">All statuses</option>
              <option value="POSTED">Posted</option>
              <option value="PENDING">Pending</option>
              <option value="FAILED">Failed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </label>
          <label>Type
            <select value={typeFilter} onChange={(event) => { setTypeFilter(event.target.value); }}>
              <option value="">All types</option>
            </select>
          </label>
          <label htmlFor="all-transactions-start-date">Start date
            <DatePicker id="all-transactions-start-date" value={startDate} onChange={setStartDate} />
          </label>
          <label htmlFor="all-transactions-end-date">End date
            <DatePicker id="all-transactions-end-date" value={endDate} onChange={setEndDate} />
          </label>
          <button type="button" onClick={() => { setSearch(''); setStatusFilter(''); setTypeFilter(''); setStartDate(''); setEndDate(''); }}>Clear filters</button>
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
                <td colSpan={ALL_COLUMNS.length + 1} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No transactions match the filters.</td>
              </tr>
            </tbody>
          </table>
          <nav className="grid-footer ui-pagination" aria-label="All transactions pages">
            <div className="ui-page-size">
              <span role="status">0 of 0 transactions</span>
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
