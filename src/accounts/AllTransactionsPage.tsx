import { useState } from 'react';
import { Search, TableColumnsSplit, RotateCcw } from 'lucide-react';
import { DatePicker } from '../ui/DatePicker';
import { ActionButton } from '../ui/ActionButton';
import { PopupSelect } from '../ui/PopupSelect';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { usePagedRows } from '../ui/Pagination';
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
  const { pagination } = usePagedRows([], 'All transactions', 'transactions');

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
        <div className="clients-filters accounts-list-filters all-transaction-filters">
          <label className="clients-search accounts-search">
            <span className="visually-hidden">Search all transactions</span>
            <span className="clients-search-field"><Search size={16} aria-hidden="true" /><input type="search" value={search} placeholder="Search transactions" onChange={(event) => setSearch(event.target.value)} /></span>
          </label>
          <PopupSelect ariaLabel="Status filter" label="Status" value={statusFilter} options={[
            { value: '', label: 'All statuses' }, { value: 'POSTED', label: 'Posted' }, { value: 'PENDING', label: 'Pending' }, { value: 'FAILED', label: 'Failed' }, { value: 'CANCELLED', label: 'Cancelled' },
          ]} onChange={setStatusFilter} floatingMenu />
          <PopupSelect ariaLabel="Transaction type filter" label="Type" value={typeFilter} options={[{ value: '', label: 'All types' }]} onChange={setTypeFilter} floatingMenu />
          <label htmlFor="all-transactions-start-date">Start date
            <DatePicker id="all-transactions-start-date" value={startDate} onChange={setStartDate} />
          </label>
          <label htmlFor="all-transactions-end-date">End date
            <DatePicker id="all-transactions-end-date" value={endDate} onChange={setEndDate} />
          </label>
          <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={() => { setSearch(''); setStatusFilter(''); setTypeFilter(''); setStartDate(''); setEndDate(''); }}>Clear filters</ActionButton>
          <button type="button" className="button-secondary accounts-columns-toggle" onClick={() => setShowColumnMenu((v) => !v)} aria-label="Show or hide columns" title="Columns" aria-expanded={showColumnMenu} aria-controls="all-transaction-columns">
            <TableColumnsSplit size={16} aria-hidden="true" />
          </button>
        </div>
        <ColumnVisibilityMenu open={showColumnMenu} id="all-transaction-columns">
          {ALL_COLUMNS.map((column) => <label key={column} className="clients-column-option"><input type="checkbox" checked={visibleColumns.has(column)} onChange={() => toggleColumn(column)} />{column}</label>)}
        </ColumnVisibilityMenu>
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
                <td colSpan={ALL_COLUMNS.filter(colVisible).length + 1} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>Transaction records will appear when the transaction service is connected.</td>
              </tr>
            </tbody>
          </table>
          {pagination}
        </div>
      </section>
    </>
  );
}
