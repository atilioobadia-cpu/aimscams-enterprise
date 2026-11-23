import { useState } from 'react';
import { TableColumnsSplit } from 'lucide-react';
import '../accounts/loan-applications.css';

const ALL_COLUMNS = ['Creation Date', 'Client Name', 'Account Number', 'Transaction Reference ID', 'External Id', 'Payment Provider', 'Transaction Type', 'Status', 'Reconciled', 'Amount (TSh)', 'Actions'] as const;

export default function OnlineTransactionsPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [providerFilter, setProviderFilter] = useState('');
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
          <h1>Online transactions</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label="Online transactions">
        <div className="shell-panel-header">
          <h2 id="online-transactions-title">Online transactions</h2>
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
              <option value="PENDING">Pending</option>
              <option value="COMPLETED">Completed</option>
              <option value="FAILED">Failed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </label>
          <label>Payment provider
            <select value={providerFilter} onChange={(event) => { setProviderFilter(event.target.value); }}>
              <option value="">All providers</option>
            </select>
          </label>
          <label>Start date
            <input type="date" />
          </label>
          <label>End date
            <input type="date" />
          </label>
          <button type="button" onClick={() => { setSearch(''); setStatusFilter(''); setProviderFilter(''); }}>Clear filters</button>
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
                {colVisible('Creation Date') && <th scope="col">Creation Date</th>}
                {colVisible('Client Name') && <th scope="col">Client Name</th>}
                {colVisible('Account Number') && <th scope="col">Account Number</th>}
                {colVisible('Transaction Reference ID') && <th scope="col">Transaction Reference ID</th>}
                {colVisible('External Id') && <th scope="col">External Id</th>}
                {colVisible('Payment Provider') && <th scope="col">Payment Provider</th>}
                {colVisible('Transaction Type') && <th scope="col">Transaction Type</th>}
                {colVisible('Status') && <th scope="col">Status</th>}
                {colVisible('Reconciled') && <th scope="col">Reconciled</th>}
                {colVisible('Amount (TSh)') && <th scope="col">Amount (TSh)</th>}
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td colSpan={ALL_COLUMNS.length} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No online transactions match the filters.</td>
              </tr>
            </tbody>
          </table>
          <nav className="grid-footer ui-pagination" aria-label="Online transactions pages">
            <div className="ui-page-size">
              <span role="status">0 of 0 online transactions</span>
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