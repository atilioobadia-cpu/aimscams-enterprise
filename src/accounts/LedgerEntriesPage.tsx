import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Download,
  FileSpreadsheet,
  FileText,
  Inbox,
  RefreshCw,
  RotateCcw,
  Search,
  TableColumnsSplit,
} from 'lucide-react';
import { isApiError } from '../api/client';
import { getJournalLines, getPostingOptions, type JournalLineView, type PostingOption } from '../api/transactions';
import { ActionButton } from '../ui/ActionButton';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { DatePicker } from '../ui/DatePicker';
import { downloadCsv, downloadExcel } from '../ui/download';
import { downloadPdf } from '../ui/downloadPdf';
import { notify } from '../ui/notify';
import { usePagedRows } from '../ui/Pagination';
import { PopupSelect } from '../ui/PopupSelect';
import { RecordDetailModal } from '../ui/RecordDetailModal';
import { clickableRowProps } from '../ui/rowClick';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { formatMinorUnits } from './TransactionActionDialog';
import '../accounts/loan-applications.css';
import './asset-forms.css';

const ALL_COLUMNS = [
  'Entry number',
  'Transaction number',
  'Type',
  'Posting date',
  'Ledger code',
  'Ledger name',
  'Debit (TZS)',
  'Credit (TZS)',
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
  'Debit (TZS)': 'debitMinorUnits',
  'Credit (TZS)': 'creditMinorUnits',
  Memo: 'memo',
};

const KNOWN_TYPE_LABELS: Record<string, string> = {
  JOURNAL: 'Journal',
  RECEIPT: 'Receipt',
  PAYMENT: 'Payment',
  CONTRA: 'Contra',
};

const JOURNAL_TAKE = 500;

function formatEntryType(value: string): string {
  const normalized = value.trim().toUpperCase();
  return KNOWN_TYPE_LABELS[normalized]
    ?? value.replace(/[_-]+/g, ' ').replace(/\b\w/g, (character) => character.toUpperCase());
}

function dateRangeSubtitle(startDate: string, endDate: string): string {
  if (startDate && endDate) return `Ledger Entries from ${startDate} to ${endDate}`;
  if (startDate) return `Ledger Entries from ${startDate}`;
  if (endDate) return `Ledger Entries up to ${endDate}`;
  return 'All posted ledger entries';
}

export default function LedgerEntriesPage() {
  const [search, setSearch] = useState('');
  const [ledgerFilter, setLedgerFilter] = useState('');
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
  const [ledgerOptions, setLedgerOptions] = useState<readonly PostingOption[]>([]);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [optionsError, setOptionsError] = useState<string | null>(null);
  const [viewing, setViewing] = useState<JournalLineView | null>(null);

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

  const entryTypeOptions = useMemo(() => {
    const values = [...new Set(rows.map((row) => String(row.transactionType ?? '')).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    return [{ value: '', label: 'All types' }, ...values.map((value) => ({ value, label: formatEntryType(value) }))];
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

  const { pagination, visibleRows, page, pageSize } = usePagedRows(filteredRows, 'Ledger entries');
  const visibleColumnList = ALL_COLUMNS.filter((column) => visibleColumns.has(column));
  const cellCount = visibleColumnList.length + 1;

  const ledgerSelectOptions = optionsError || optionsLoading
    ? [{ value: '', label: optionsLoading ? 'Loading ledgers' : 'Ledger options unavailable' }]
    : [{ value: '', label: 'All ledgers' }, ...ledgerOptions.map((option) => ({ value: option.id, label: `[${option.code}] ${option.name}` }))];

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
    setEntryTypeFilter('');
    setStartDate('');
    setEndDate('');
  }

  function exportCellText(row: JournalLineView, column: LedgerColumn): string {
    const value = row[FIELD_BY_COLUMN[column]];
    if (value === null || value === undefined || value === '') return '';
    if (column === 'Type') return formatEntryType(String(value));
    if (column === 'Ledger code') return `[${String(value)}]`;
    if (column === 'Debit (TZS)' || column === 'Credit (TZS)') {
      const numeric = Number(value);
      return numeric > 0 ? formatMinorUnits(numeric) : '';
    }
    return String(value);
  }

  function exportRows() {
    return filteredRows.map((row) => visibleColumnList.map((column) => exportCellText(row, column)));
  }

  function renderCell(row: JournalLineView, column: LedgerColumn) {
    const value = row[FIELD_BY_COLUMN[column]];
    if (column === 'Ledger code') {
      return value ? <span className="ledger-code-badge">[{String(value)}]</span> : '—';
    }
    if (column === 'Type') {
      return value ? formatEntryType(String(value)) : '—';
    }
    if (column === 'Debit (TZS)' || column === 'Credit (TZS)') {
      const numeric = Number(value);
      return Number.isFinite(numeric) && numeric > 0 ? formatMinorUnits(numeric) : '—';
    }
    return value === null || value === undefined || value === '' ? '—' : String(value);
  }

  return (
    <>
      <div className="shell-heading loans-page-heading">
        <div>
          <h1>
            <BookOpen className="loans-title-icon" size={22} aria-hidden="true" />
            Ledger Entries
          </h1>
          <p className="accounting-heading-sub">{dateRangeSubtitle(startDate, endDate)}</p>
        </div>
        <div className="accounts-heading-actions panel-actions">
          <ActionButton
            type="button"
            icon={<FileText />}
            className="accounts-outline-action"
            disabled={filteredRows.length === 0}
            onClick={() => { downloadPdf('ledger-entries', visibleColumnList, exportRows()); notify.success({ title: 'Report downloaded', message: 'Ledger entries exported as PDF.' }); }}
          >
            Download PDF
          </ActionButton>
          <ActionButton
            type="button"
            icon={<FileSpreadsheet />}
            className="accounts-outline-action"
            disabled={filteredRows.length === 0}
            onClick={() => { downloadExcel('ledger-entries.xls', visibleColumnList, exportRows()); notify.success({ title: 'Report downloaded', message: 'Ledger entries exported as Excel.' }); }}
          >
            Download Excel
          </ActionButton>
          <ActionButton
            type="button"
            icon={<Download />}
            className="accounts-outline-action"
            disabled={filteredRows.length === 0}
            onClick={() => { downloadCsv('ledger-entries.csv', visibleColumnList, exportRows()); notify.success({ title: 'Report downloaded', message: 'Ledger entries exported as CSV.' }); }}
          >
            Download CSV
          </ActionButton>
        </div>
      </div>

      <section className="shell-panel" aria-label="Ledger entries">
        <div className="clients-filters accounts-list-filters accounting-list-filters accounts-compact-filters">
          <label className="clients-search accounts-search">
            <span className="accounts-filter-label">Search</span>
            <span className="clients-search-field">
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                name="search-ledger-entries"
                aria-label="Search ledger entries"
                value={search}
                placeholder="Search ledger entries"
                onChange={(event) => setSearch(event.target.value)}
              />
            </span>
          </label>
          <label className="accounts-filter-date" htmlFor="ledger-entries-start-date">
            <span>Start date</span>
            <DatePicker id="ledger-entries-start-date" value={startDate} onChange={setStartDate} />
          </label>
          <label className="accounts-filter-date" htmlFor="ledger-entries-end-date">
            <span>End date</span>
            <DatePicker id="ledger-entries-end-date" value={endDate} onChange={setEndDate} />
          </label>
          <PopupSelect
            ariaLabel="Ledger account filter"
            label="Ledger Account"
            value={ledgerFilter}
            options={ledgerSelectOptions}
            onChange={setLedgerFilter}
            floatingMenu
            disabled={optionsLoading || Boolean(optionsError)}
          />
          <PopupSelect
            ariaLabel="Entry type filter"
            label="Entry Type"
            value={entryTypeFilter}
            options={entryTypeOptions}
            onChange={setEntryTypeFilter}
            floatingMenu
            disabled={loading}
          />
          <div className="accounts-filter-actions">
            <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={clearFilters}>
              Clear filters
            </ActionButton>
            <ActionButton
              type="button"
              icon={<RefreshCw />}
              className="button-secondary"
              onClick={() => setReloadToken((token) => token + 1)}
            >
              Refresh
            </ActionButton>
            <button
              type="button"
              className="button-secondary accounts-columns-toggle"
              onClick={() => setShowColumnMenu((open) => !open)}
              aria-label="Show or hide columns"
              title="Columns"
              aria-expanded={showColumnMenu}
              aria-controls="ledger-entry-columns"
            >
              <TableColumnsSplit size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
        <ColumnVisibilityMenu open={showColumnMenu} id="ledger-entry-columns">
          {ALL_COLUMNS.map((column) => (
            <label key={column} className="clients-column-option">
              <input type="checkbox" checked={visibleColumns.has(column)} onChange={() => toggleColumn(column)} />
              {column}
            </label>
          ))}
        </ColumnVisibilityMenu>
        <div className="loan-applications-table-wrap">
          <table className="loan-applications-table">
            <thead>
              <tr>
                <th scope="col" className="ui-serial-number">S/N</th>
                {visibleColumnList.map((column) => (
                  <th
                    key={column}
                    scope="col"
                    className={column === 'Debit (TZS)' || column === 'Credit (TZS)' ? 'loan-money-cell' : undefined}
                  >
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={cellCount}><LoadingState label="Loading ledger entries" /></td></tr>
              ) : forbidden ? (
                <tr><td colSpan={cellCount}><ForbiddenState message="You do not have access to ledger entries." /></td></tr>
              ) : error ? (
                <tr><td colSpan={cellCount}><ErrorState message={error} onRetry={() => setReloadToken((token) => token + 1)} /></td></tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={cellCount}>
                    <div className="client-empty-state" role="status">
                      <Inbox size={28} aria-hidden="true" />
                      <strong>No Entries Found</strong>
                      <span>No entries match your current filter criteria.</span>
                    </div>
                  </td>
                </tr>
              ) : visibleRows.map((row, index) => (
                <tr key={row.id} {...clickableRowProps(() => setViewing(row))}>
                  <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                  {visibleColumnList.map((column) => (
                    <td
                      key={column}
                      className={column === 'Debit (TZS)' || column === 'Credit (TZS)' ? 'loan-money-cell' : undefined}
                    >
                      {renderCell(row, column)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {pagination}
        </div>
      </section>

      <RecordDetailModal
        open={viewing !== null}
        title={viewing ? `Ledger entry ${viewing.entryNumber || ''}` : 'Ledger entry details'}
        onClose={() => setViewing(null)}
        sections={viewing ? [{
          title: 'Posting details',
          fields: [
            { label: 'Entry number', value: viewing.entryNumber || '—' },
            { label: 'Transaction number', value: viewing.transactionNumber || '—' },
            { label: 'Entry type', value: viewing.transactionType ? formatEntryType(String(viewing.transactionType)) : '—' },
            { label: 'Posting date', value: viewing.postingDate || '—' },
            { label: 'Ledger code', value: viewing.ledgerCode ? `[${viewing.ledgerCode}]` : '—' },
            { label: 'Ledger name', value: viewing.ledgerName || '—' },
            { label: 'Debit (TZS)', value: Number(viewing.debitMinorUnits ?? 0) > 0 ? formatMinorUnits(Number(viewing.debitMinorUnits)) : '—' },
            { label: 'Credit (TZS)', value: Number(viewing.creditMinorUnits ?? 0) > 0 ? formatMinorUnits(Number(viewing.creditMinorUnits)) : '—' },
            { label: 'Memo', value: viewing.memo || viewing.transactionNarration || '—', wide: true },
          ],
        }] : []}
      />
    </>
  );
}
