import { useEffect, useMemo, useState } from 'react';
import { Search, TableColumnsSplit, RotateCcw, Download } from 'lucide-react';
import { DatePicker } from '../ui/DatePicker';
import { ActionButton } from '../ui/ActionButton';
import { PopupSelect } from '../ui/PopupSelect';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { usePagedRows } from '../ui/Pagination';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { downloadCsv } from '../ui/download';
import { getJournalLines, getPostingOptions, type JournalLineView, type PostingOption } from '../api/transactions';
import { isApiError } from '../api/client';
import '../accounts/loan-applications.css';

const ALL_COLUMNS = [
  'Entry number',
  'Transaction number',
  'Type',
  'Posting date',
  'Ledger code',
  'Ledger name',
  'Debit (TZS minor units)',
  'Credit (TZS minor units)',
  'Memo',
] as const;

type LedgerColumn = typeof ALL_COLUMNS[number];

const FIELD_BY_COLUMN: Record<LedgerColumn, keyof JournalLineView> = {
  'Entry number': 'entryNumber',
  'Transaction number': 'transactionNumber',
  Type: 'transactionType',
  'Posting date': 'postingDate',
  'Ledger code': 'ledgerCode',
  'Ledger name': 'ledgerName',
  'Debit (TZS minor units)': 'debitMinorUnits',
  'Credit (TZS minor units)': 'creditMinorUnits',
  Memo: 'memo',
};

const JOURNAL_TAKE = 500;

export default function LedgerEntriesPage() {
  const [search, setSearch] = useState('');
  const [ledgerFilter, setLedgerFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(() => new Set(ALL_COLUMNS));
  const [rows, setRows] = useState<readonly JournalLineView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const [ledgerOptions, setLedgerOptions] = useState<readonly PostingOption[]>([]);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [optionsError, setOptionsError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setOptionsLoading(true);
    setOptionsError(null);
    getPostingOptions(controller.signal)
      .then((options) => {
        if (controller.signal.aborted) return;
        setLedgerOptions(Array.isArray(options?.ledgers) ? options.ledgers : []);
        if (!Array.isArray(options?.ledgers)) setOptionsError('Ledger options could not be loaded.');
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setOptionsError(cause instanceof Error ? cause.message : 'Ledger options could not be loaded.');
      })
      .finally(() => { if (!controller.signal.aborted) setOptionsLoading(false); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    void reloadToken;
    let active = true;
    setRows([]);
    setLoading(true);
    setError(null);
    setForbidden(false);
    getJournalLines({
      ledgerId: ledgerFilter || undefined,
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
        setError(cause instanceof Error ? cause.message : 'Ledger entries could not be loaded.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [ledgerFilter, startDate, endDate, reloadToken]);

  const filteredRows = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return rows;
    return rows.filter((row) => [
      row.entryNumber,
      row.transactionNumber,
      row.ledgerCode,
      row.ledgerName,
      row.memo,
    ].some((value) => String(value ?? '').toLowerCase().includes(query)));
  }, [rows, search]);
  const { pagination, visibleRows, page, pageSize } = usePagedRows(filteredRows, 'Ledger entries');
  const visibleColumnList = ALL_COLUMNS.filter((column) => visibleColumns.has(column));
  const cellCount = visibleColumnList.length + 1;

  const ledgerSelectOptions = optionsError || optionsLoading
    ? [{ value: '', label: optionsLoading ? 'Loading ledgers' : 'Ledger options unavailable' }]
    : [{ value: '', label: 'All ledgers' }, ...ledgerOptions.map((option) => ({ value: option.id, label: `${option.code} - ${option.name}` }))];

  function toggleColumn(column: string) {
    setVisibleColumns((current) => {
      const next = new Set(current);
      if (next.has(column)) next.delete(column); else next.add(column);
      return next;
    });
  }

  function clearFilters() {
    setSearch('');
    setLedgerFilter('');
    setStartDate('');
    setEndDate('');
  }

  function displayValue(row: JournalLineView, column: LedgerColumn) {
    const value = row[FIELD_BY_COLUMN[column]];
    return value === null || value === undefined || value === '' ? '—' : String(value);
  }

  function downloadEntries() {
    const rowsForExport = filteredRows.map((row) => visibleColumnList.map((column) => {
      const value = row[FIELD_BY_COLUMN[column]];
      return value === null || value === undefined ? '' : String(value);
    }));
    downloadCsv('ledger-entries.csv', visibleColumnList, rowsForExport);
  }

  return (
    <>
      <div className="shell-heading">
        <div><h1>Ledger entries</h1></div>
        <div className="panel-actions">
          <ActionButton type="button" icon={<Download />} className="button-secondary" onClick={downloadEntries}>Download</ActionButton>
        </div>
      </div>
      <section className="shell-panel" aria-label="Ledger entries">
        <div className="clients-filters accounts-list-filters accounts-compact-filters">
          <label className="clients-search accounts-search">
            <span className="accounts-filter-label">Search</span>
            <span className="clients-search-field"><Search size={16} aria-hidden="true" /><input type="search" name="search-ledger-entries" aria-label="Search ledger entries" value={search} placeholder="Search ledger entries" onChange={(event) => setSearch(event.target.value)} /></span>
          </label>
          <PopupSelect ariaLabel="Ledger filter" label="Ledger" value={ledgerFilter} options={ledgerSelectOptions} onChange={setLedgerFilter} floatingMenu disabled={optionsLoading || Boolean(optionsError)} />
          <label className="accounts-filter-date" htmlFor="ledger-entries-start-date"><span>Start date</span>
            <DatePicker id="ledger-entries-start-date" value={startDate} onChange={setStartDate} />
          </label>
          <label className="accounts-filter-date" htmlFor="ledger-entries-end-date"><span>End date</span>
            <DatePicker id="ledger-entries-end-date" value={endDate} onChange={setEndDate} />
          </label>
          <div className="accounts-filter-actions">
          <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={clearFilters}>Clear filters</ActionButton>
          <button type="button" className="button-secondary accounts-columns-toggle" onClick={() => setShowColumnMenu((open) => !open)} aria-label="Show or hide columns" title="Columns" aria-expanded={showColumnMenu} aria-controls="ledger-entry-columns">
            <TableColumnsSplit size={16} aria-hidden="true" />
          </button>
          </div>
        </div>
        <ColumnVisibilityMenu open={showColumnMenu} id="ledger-entry-columns">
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
              {loading ? <tr><td colSpan={cellCount} style={{ textAlign: 'center', padding: 'var(--space-4)' }}><LoadingState label="Loading ledger entries" /></td></tr>
                : forbidden ? <tr><td colSpan={cellCount} style={{ textAlign: 'center', padding: 'var(--space-4)' }}><ForbiddenState message="You do not have access to ledger entries." /></td></tr>
                  : error ? <tr><td colSpan={cellCount} style={{ textAlign: 'center', padding: 'var(--space-4)' }}><ErrorState message={error} onRetry={() => setReloadToken((token) => token + 1)} /></td></tr>
                    : rows.length === 0 ? <tr><td colSpan={cellCount} style={{ textAlign: 'center', padding: 'var(--space-4)' }}><EmptyState title="No ledger entries are available." /></td></tr>
                      : filteredRows.length === 0 ? <tr><td colSpan={cellCount} style={{ textAlign: 'center', padding: 'var(--space-4)' }}><EmptyState title="No ledger entries match these filters." /></td></tr>
                        : visibleRows.map((row, index) => <tr key={row.id}>
                          <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                          {visibleColumnList.map((column) => <td key={column}>{displayValue(row, column)}</td>)}
                        </tr>)}
            </tbody>
          </table>
          {pagination}
        </div>
      </section>
    </>
  );
}
