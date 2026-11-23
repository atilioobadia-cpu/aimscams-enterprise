import { useState } from 'react';
import { Search, TableColumnsSplit, RotateCcw, Download } from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import { PopupSelect } from '../ui/PopupSelect';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import '../accounts/loan-applications.css';
import { usePagedRows } from '../ui/Pagination';

const ALL_COLUMNS = ['Date', 'Entry ID', 'Details', 'Entry Type', 'Status', 'Ledger Code', 'Ledger Name', 'Debit (TSh)', 'Credit (TSh)', 'Actions'] as const;

export default function EntriesPage() {
  const [search, setSearch] = useState('');
  const [entryTypeFilter, setEntryTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [archivedFilter, setArchivedFilter] = useState('');
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(new Set(ALL_COLUMNS));
  const { pagination } = usePagedRows<string>([], 'Entries', 'entries');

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
            <ActionButton type="button" icon={<Download />} className="button-secondary" disabled title="Export is unavailable until the accounting entries service is connected">Download</ActionButton>
          </div>
        </div>
        <div className="clients-filters accounts-list-filters">
          <label className="clients-search accounts-search">
            <span className="visually-hidden">Search entries</span>
            <span className="clients-search-field"><Search size={16} aria-hidden="true" /><input type="search" value={search} placeholder="Search entries" onChange={(event) => setSearch(event.target.value)} /></span>
          </label>
          <PopupSelect ariaLabel="Entry type filter" label="Entry type" value={entryTypeFilter} options={[
            { value: '', label: 'All types' }, { value: 'JOURNAL', label: 'Journal' }, { value: 'PAYMENT', label: 'Payment' }, { value: 'RECEIPT', label: 'Receipt' }, { value: 'CONTRA', label: 'Contra' },
          ]} onChange={setEntryTypeFilter} floatingMenu />
          <PopupSelect ariaLabel="Entry status filter" label="Status" value={statusFilter} options={[{ value: '', label: 'Statuses unavailable' }]} onChange={setStatusFilter} floatingMenu disabled />
          <PopupSelect ariaLabel="Archived entries filter" label="Archived" value={archivedFilter} options={[
            { value: '', label: 'All' }, { value: 'yes', label: 'Archived' }, { value: 'no', label: 'Not archived' },
          ]} onChange={setArchivedFilter} floatingMenu />
          <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={() => { setSearch(''); setEntryTypeFilter(''); setStatusFilter(''); setArchivedFilter(''); }}>Clear filters</ActionButton>
          <button type="button" className="button-secondary accounts-columns-toggle" onClick={() => setShowColumnMenu((v) => !v)} aria-label="Show or hide columns" title="Columns" aria-expanded={showColumnMenu} aria-controls="entry-columns">
            <TableColumnsSplit size={16} aria-hidden="true" />
          </button>
        </div>
        <ColumnVisibilityMenu open={showColumnMenu} id="entry-columns">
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
                <td colSpan={ALL_COLUMNS.filter(colVisible).length + 1} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>Journal entries will appear here when the accounting entries service is connected.</td>
              </tr>
            </tbody>
          </table>
          {pagination}
        </div>
      </section>

    </>
  );
}
