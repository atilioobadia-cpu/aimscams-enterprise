import { useEffect, useMemo, useState } from 'react';
import { Search, TableColumnsSplit, RotateCcw, Download, Plus } from 'lucide-react';
import { DatePicker } from '../ui/DatePicker';
import { ActionButton } from '../ui/ActionButton';
import { PopupSelect } from '../ui/PopupSelect';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { usePagedRows } from '../ui/Pagination';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { downloadCsv } from '../ui/download';
import { getJournalLines, type JournalLineView } from '../api/transactions';
import { isApiError } from '../api/client';
import { formatMinorUnits } from './TransactionActionDialog';
import TransactionDialog from './TransactionDialog';
import { useAuth } from '../session/AuthProvider';
import '../accounts/loan-applications.css';

const ALL_COLUMNS = [
  'Date',
  'Entry ID',
  'Details',
  'Entry Type',
  'Status',
  'Ledger Code',
  'Ledger Name',
  'Debit (TZS)',
  'Credit (TZS)',
] as const;

type EntryColumn = typeof ALL_COLUMNS[number];

const FIELD_BY_COLUMN: Record<EntryColumn, keyof JournalLineView | null> = {
  Date: 'postingDate',
  'Entry ID': 'entryNumber',
  Details: 'memo',
  'Entry Type': 'transactionType',
  Status: null,
  'Ledger Code': 'ledgerCode',
  'Ledger Name': 'ledgerName',
  'Debit (TZS)': 'debitMinorUnits',
  'Credit (TZS)': 'creditMinorUnits',
};

const KNOWN_ENTRY_TYPE_LABELS: Record<string, string> = {
  JOURNAL: 'Journal',
  RECEIPT: 'Receipt',
  PAYMENT: 'Payment',
  CONTRA: 'Contra',
};

const JOURNAL_TAKE = 500;

function entryTypeLabel(value: string) {
  const normalized = value.trim().toUpperCase();
  return KNOWN_ENTRY_TYPE_LABELS[normalized]
    ?? value.replace(/[_-]+/g, ' ').replace(/\b\w/g, (character) => character.toUpperCase());
}

export default function EntriesPage() {
  const [search, setSearch] = useState('');
  const [entryTypeFilter, setEntryTypeFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(() => new Set(ALL_COLUMNS));
  const [rows, setRows] = useState<readonly JournalLineView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const [showJournalDialog, setShowJournalDialog] = useState(false);
  const { can } = useAuth();
  const canCreateJournal = can('transactions.create');

  useEffect(() => {
    void reloadToken;
    let active = true;
    setRows([]);
    setLoading(true);
    setError(null);
    setForbidden(false);
    getJournalLines({
      from: startDate || undefined,
      to: endDate || undefined,
      take: JOURNAL_TAKE,
    })
      .then((payload) => {
        if (!active) return;
        if (!Array.isArray(payload)) throw new Error('The journal response was not a list.');
        setRows(payload as readonly JournalLineView[]);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setForbidden(isApiError(cause) && cause.status === 403);
        setError(cause instanceof Error ? cause.message : 'Entries could not be loaded.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [startDate, endDate, reloadToken]);

  const entryTypeOptions = useMemo(() => {
    const values = [...new Set(rows.map((row) => String(row.transactionType ?? '')).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    return [{ value: '', label: 'All types' }, ...values.map((value) => ({ value, label: entryTypeLabel(value) }))];
  }, [rows]);

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (entryTypeFilter && String(row.transactionType ?? '') !== entryTypeFilter) return false;
      if (!query) return true;
      return [
        row.entryNumber,
        row.transactionNumber,
        row.ledgerCode,
        row.ledgerName,
        row.memo,
      ].some((value) => String(value ?? '').toLowerCase().includes(query));
    });
  }, [rows, entryTypeFilter, search]);
  const { pagination, visibleRows, page, pageSize } = usePagedRows(filteredRows, 'Entries');
  const visibleColumnList = ALL_COLUMNS.filter((column) => visibleColumns.has(column));
  const cellCount = visibleColumnList.length + 1;

  function toggleColumn(column: string) {
    setVisibleColumns((current) => {
      const next = new Set(current);
      if (next.has(column)) next.delete(column); else next.add(column);
      return next;
    });
  }

  function clearFilters() {
    setSearch('');
    setEntryTypeFilter('');
    setStartDate('');
    setEndDate('');
  }

  function cellText(row: JournalLineView, column: EntryColumn): string {
    const field = FIELD_BY_COLUMN[column];
    if (!field) return '—';
    const value = row[field];
    if (value === null || value === undefined || value === '') return '—';
    if (column === 'Entry Type') return entryTypeLabel(String(value));
    if (column === 'Debit (TZS)' || column === 'Credit (TZS)') return formatMinorUnits(Number(value));
    return String(value);
  }

  function displayValue(row: JournalLineView, column: EntryColumn) {
    return cellText(row, column);
  }

  function downloadEntries() {
    const rowsForExport = filteredRows.map((row) => visibleColumnList.map((column) => {
      const value = cellText(row, column);
      return value === '—' ? '' : value;
    }));
    downloadCsv('entries.csv', visibleColumnList, rowsForExport);
  }

  return (
    <>
      <div className="shell-heading">
        <div><h1>Entries</h1></div>
        <div className="panel-actions">
          <ActionButton type="button" icon={<Plus />} onClick={() => setShowJournalDialog(true)} disabled={!canCreateJournal}>New journal entry</ActionButton>
          <ActionButton type="button" icon={<Download />} className="button-secondary" onClick={downloadEntries}>Download</ActionButton>
        </div>
      </div>
      <section className="shell-panel" aria-label="Entries">
        <div className="clients-filters accounts-list-filters accounts-compact-filters">
          <label className="clients-search accounts-search">
            <span className="accounts-filter-label">Search</span>
            <span className="clients-search-field"><Search size={16} aria-hidden="true" /><input type="search" name="search-entries" aria-label="Search entries" value={search} placeholder="Search entries" onChange={(event) => setSearch(event.target.value)} /></span>
          </label>
          <PopupSelect ariaLabel="Entry type filter" label="Entry type" value={entryTypeFilter} options={entryTypeOptions} onChange={setEntryTypeFilter} floatingMenu disabled={loading || rows.length === 0} />
          <label className="accounts-filter-date" htmlFor="entries-start-date"><span>Start date</span>
            <DatePicker id="entries-start-date" value={startDate} onChange={setStartDate} />
          </label>
          <label className="accounts-filter-date" htmlFor="entries-end-date"><span>End date</span>
            <DatePicker id="entries-end-date" value={endDate} onChange={setEndDate} />
          </label>
          <div className="accounts-filter-actions">
          <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={clearFilters}>Clear filters</ActionButton>
          <button type="button" className="button-secondary accounts-columns-toggle" onClick={() => setShowColumnMenu((open) => !open)} aria-label="Show or hide columns" title="Columns" aria-expanded={showColumnMenu} aria-controls="entry-columns">
            <TableColumnsSplit size={16} aria-hidden="true" />
          </button>
          </div>
        </div>
        <ColumnVisibilityMenu open={showColumnMenu} id="entry-columns">
          {ALL_COLUMNS.map((column) => <label key={column} className="clients-column-option"><input type="checkbox" checked={visibleColumns.has(column)} onChange={() => toggleColumn(column)} />{column}</label>)}
        </ColumnVisibilityMenu>
        <div className="loan-applications-table-wrap">
          <table className="loan-applications-table">
            <thead>
              <tr>
                <th scope="col" className="ui-serial-number">S/N</th>
                {visibleColumnList.map((column) => <th key={column} scope="col">{column}</th>)}
              </tr>
            </thead>
            <tbody>
              {loading ? <tr><td colSpan={cellCount} style={{ textAlign: 'center', padding: 'var(--space-4)' }}><LoadingState label="Loading entries" /></td></tr>
                : forbidden ? <tr><td colSpan={cellCount} style={{ textAlign: 'center', padding: 'var(--space-4)' }}><ForbiddenState message="You do not have access to entries." /></td></tr>
                  : error ? <tr><td colSpan={cellCount} style={{ textAlign: 'center', padding: 'var(--space-4)' }}><ErrorState message={error} onRetry={() => setReloadToken((token) => token + 1)} /></td></tr>
                    : rows.length === 0 ? <tr><td colSpan={cellCount} style={{ textAlign: 'center', padding: 'var(--space-4)' }}><EmptyState title="No entries are available." /></td></tr>
                      : filteredRows.length === 0 ? <tr><td colSpan={cellCount} style={{ textAlign: 'center', padding: 'var(--space-4)' }}><EmptyState title="No entries match these filters." /></td></tr>
                        : visibleRows.map((row, index) => <tr key={row.id}>
                          <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                          {visibleColumnList.map((column) => <td key={column}>{displayValue(row, column)}</td>)}
                        </tr>)}
            </tbody>
          </table>
          {pagination}
        </div>
      </section>
      {showJournalDialog && (
        <TransactionDialog
          type="Journal Entry"
          onClose={() => setShowJournalDialog(false)}
          onPosted={() => {
            setShowJournalDialog(false);
            setReloadToken((token) => token + 1);
          }}
        />
      )}
    </>
  );
}
