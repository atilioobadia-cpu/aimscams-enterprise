import { useState } from 'react';
import { Search, TableColumnsSplit, RotateCcw, Download } from 'lucide-react';
import { DatePicker } from '../ui/DatePicker';
import { ActionButton } from '../ui/ActionButton';
import { PopupSelect } from '../ui/PopupSelect';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { usePagedRows } from '../ui/Pagination';
import '../accounts/loan-applications.css';

const ALL_COLUMNS = ['Entry', 'Date', 'Account', 'Debit (TSh)', 'Credit (TSh)', 'Actions'] as const;

export default function LedgerEntriesPage() {
  const [search, setSearch] = useState('');
  const [accountFilter, setAccountFilter] = useState('');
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
  const { pagination } = usePagedRows([], 'Ledger entries', 'ledger entries');

  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>Ledger entries</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label="Ledger entries">
        <div className="shell-panel-header">
          <h2 id="ledger-entries-title">Ledger entries</h2>
          <div className="panel-actions">
            <ActionButton type="button" icon={<Download />} className="button-secondary" disabled title="Export is unavailable until the ledger entries service is connected">Download</ActionButton>
          </div>
        </div>
        <div className="clients-filters accounts-list-filters">
          <label className="clients-search accounts-search">
            <span className="visually-hidden">Search ledger entries</span>
            <span className="clients-search-field"><Search size={16} aria-hidden="true" /><input type="search" value={search} placeholder="Search ledger entries" onChange={(event) => setSearch(event.target.value)} /></span>
          </label>
          <PopupSelect ariaLabel="Account filter" label="Account" value={accountFilter} options={[{ value: '', label: 'Account options unavailable' }]} onChange={setAccountFilter} floatingMenu disabled />
          <label htmlFor="ledger-entries-start-date">Start date
            <DatePicker id="ledger-entries-start-date" value={startDate} onChange={setStartDate} />
          </label>
          <label htmlFor="ledger-entries-end-date">End date
            <DatePicker id="ledger-entries-end-date" value={endDate} onChange={setEndDate} />
          </label>
          <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={() => { setSearch(''); setAccountFilter(''); setStartDate(''); setEndDate(''); }}>Clear filters</ActionButton>
          <button type="button" className="button-secondary accounts-columns-toggle" onClick={() => setShowColumnMenu((v) => !v)} aria-label="Show or hide columns" title="Columns" aria-expanded={showColumnMenu} aria-controls="ledger-entry-columns">
            <TableColumnsSplit size={16} aria-hidden="true" />
          </button>
        </div>
        <ColumnVisibilityMenu open={showColumnMenu} id="ledger-entry-columns">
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
                <td colSpan={ALL_COLUMNS.filter(colVisible).length + 1} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>Ledger entries will appear here when journal posting is connected.</td>
              </tr>
            </tbody>
          </table>
          {pagination}
        </div>
      </section>
    </>
  );
}
