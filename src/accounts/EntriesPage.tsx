import { useEffect, useMemo, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  FileText,
  Inbox,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  TableColumnsSplit,
  TrendingUp,
} from 'lucide-react';
import { isApiError } from '../api/client';
import { getJournalLines, type JournalLineView } from '../api/transactions';
import { useAuth } from '../session/AuthProvider';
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
import TransactionDialog from './TransactionDialog';
import '../accounts/loan-applications.css';
import './asset-forms.css';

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

function dateRangeSubtitle(startDate: string, endDate: string): string {
  if (startDate && endDate) return `Entries from ${startDate} to ${endDate}`;
  if (startDate) return `Entries from ${startDate}`;
  if (endDate) return `Entries up to ${endDate}`;
  return 'All accounting entries';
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
  const [viewingEntry, setViewingEntry] = useState<JournalLineView | null>(null);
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
        row.transactionNarration,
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

  function exportCellText(row: JournalLineView, column: EntryColumn): string {
    if (column === 'Status') return 'Posted';
    const field = FIELD_BY_COLUMN[column];
    if (!field) return '';
    const value = row[field];
    if (value === null || value === undefined || value === '') return '';
    if (column === 'Entry Type') return entryTypeLabel(String(value));
    if (column === 'Ledger Code') return `[${String(value)}]`;
    if (column === 'Debit (TZS)' || column === 'Credit (TZS)') {
      const numeric = Number(value);
      return numeric > 0 ? formatMinorUnits(numeric) : '';
    }
    return String(value);
  }

  function exportRows() {
    return filteredRows.map((row) => visibleColumnList.map((column) => exportCellText(row, column)));
  }

  function renderCell(row: JournalLineView, column: EntryColumn, isContinuation: boolean) {
    if (isContinuation && (column === 'Date' || column === 'Entry ID' || column === 'Details' || column === 'Entry Type' || column === 'Status')) {
      return '';
    }
    if (column === 'Status') {
      return <span className="loan-status-pill is-active">Posted</span>;
    }
    if (column === 'Ledger Code') {
      return row.ledgerCode ? <span className="ledger-code-badge">[{row.ledgerCode}]</span> : '—';
    }
    if (column === 'Debit (TZS)' || column === 'Credit (TZS)') {
      const numeric = Number(row[FIELD_BY_COLUMN[column] as 'debitMinorUnits' | 'creditMinorUnits']);
      return numeric > 0 ? formatMinorUnits(numeric) : '—';
    }
    if (column === 'Entry Type') {
      return row.transactionType ? entryTypeLabel(String(row.transactionType)) : '—';
    }
    if (column === 'Details') {
      return row.memo || row.transactionNarration || '—';
    }
    const field = FIELD_BY_COLUMN[column];
    if (!field) return '—';
    const value = row[field];
    return value === null || value === undefined || value === '' ? '—' : String(value);
  }

  return (
    <>
      <div className="shell-heading loans-page-heading">
        <div>
          <h1>
            <TrendingUp className="loans-title-icon" size={22} aria-hidden="true" />
            Entries
          </h1>
          <p className="accounting-heading-sub">{dateRangeSubtitle(startDate, endDate)}</p>
        </div>
        <div className="accounts-heading-actions panel-actions">
          <ActionButton
            type="button"
            icon={<Plus />}
            className="accounts-outline-action"
            onClick={() => setShowJournalDialog(true)}
            disabled={!canCreateJournal}
          >
            New Journal Entry
          </ActionButton>
          <ActionButton
            type="button"
            icon={<FileText />}
            className="accounts-outline-action"
            disabled={filteredRows.length === 0}
            onClick={() => { downloadPdf('entries', visibleColumnList, exportRows()); notify.success({ title: 'Report downloaded', message: 'Journal entries exported as PDF.' }); }}
          >
            Download PDF
          </ActionButton>
          <ActionButton
            type="button"
            icon={<FileSpreadsheet />}
            className="accounts-outline-action"
            disabled={filteredRows.length === 0}
            onClick={() => { downloadExcel('entries.xls', visibleColumnList, exportRows()); notify.success({ title: 'Report downloaded', message: 'Journal entries exported as Excel.' }); }}
          >
            Download Excel
          </ActionButton>
          <ActionButton
            type="button"
            icon={<Download />}
            className="accounts-outline-action"
            disabled={filteredRows.length === 0}
            onClick={() => { downloadCsv('entries.csv', visibleColumnList, exportRows()); notify.success({ title: 'Report downloaded', message: 'Journal entries exported as CSV.' }); }}
          >
            Download CSV
          </ActionButton>
        </div>
      </div>

      <section className="shell-panel" aria-label="Entries">
        <div className="clients-filters accounts-list-filters accounting-list-filters accounts-compact-filters">
          <label className="clients-search accounts-search">
            <span className="accounts-filter-label">Search</span>
            <span className="clients-search-field">
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                name="search-entries"
                aria-label="Search entries"
                value={search}
                placeholder="Search entries"
                onChange={(event) => setSearch(event.target.value)}
              />
            </span>
          </label>
          <label className="accounts-filter-date" htmlFor="entries-start-date">
            <span>Start date</span>
            <DatePicker id="entries-start-date" value={startDate} onChange={setStartDate} />
          </label>
          <label className="accounts-filter-date" htmlFor="entries-end-date">
            <span>End date</span>
            <DatePicker id="entries-end-date" value={endDate} onChange={setEndDate} />
          </label>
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
              aria-controls="entry-columns"
            >
              <TableColumnsSplit size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
        <ColumnVisibilityMenu open={showColumnMenu} id="entry-columns">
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
                <tr><td colSpan={cellCount}><LoadingState label="Loading entries" /></td></tr>
              ) : forbidden ? (
                <tr><td colSpan={cellCount}><ForbiddenState message="You do not have access to entries." /></td></tr>
              ) : error ? (
                <tr><td colSpan={cellCount}><ErrorState message={error} onRetry={() => setReloadToken((token) => token + 1)} /></td></tr>
              ) : filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={cellCount}>
                    <div className="client-empty-state" role="status">
                      <Inbox size={28} aria-hidden="true" />
                      <span>{rows.length === 0 ? 'No data available' : 'No entries match these filters.'}</span>
                    </div>
                  </td>
                </tr>
              ) : visibleRows.map((row, index) => {
                const previous = index > 0 ? visibleRows[index - 1] : null;
                const isContinuation = Boolean(previous?.entryNumber && previous.entryNumber === row.entryNumber);
                return (
                  <tr
                    key={row.id}
                    {...clickableRowProps(
                      () => setViewingEntry(row),
                      isContinuation ? 'entry-group-cont' : index > 0 ? 'entry-group-start' : undefined,
                    )}
                  >
                    <td className="ui-serial-number">{isContinuation ? '' : (page - 1) * pageSize + index + 1}</td>
                    {visibleColumnList.map((column) => (
                      <td
                        key={column}
                        className={column === 'Debit (TZS)' || column === 'Credit (TZS)' ? 'loan-money-cell' : undefined}
                      >
                        {renderCell(row, column, isContinuation)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
          {pagination}
        </div>
      </section>

      <RecordDetailModal
        open={viewingEntry !== null}
        title={viewingEntry ? `Journal entry ${viewingEntry.entryNumber || viewingEntry.transactionNumber || ''}` : 'Journal entry details'}
        onClose={() => setViewingEntry(null)}
        sections={viewingEntry ? [{
          title: 'Entry header',
          fields: [
            { label: 'Entry number', value: viewingEntry.entryNumber || '—' },
            { label: 'Transaction number', value: viewingEntry.transactionNumber || '—' },
            { label: 'Posting date', value: viewingEntry.postingDate || '—' },
            { label: 'Entry type', value: viewingEntry.transactionType ? entryTypeLabel(String(viewingEntry.transactionType)) : '—' },
            { label: 'Status', value: <span className="loan-status-pill is-active">Posted</span> },
            { label: 'Narration', value: viewingEntry.transactionNarration || viewingEntry.memo || '—', wide: true },
          ],
        }] : []}
        extraContent={viewingEntry ? (() => {
          const entryLines = viewingEntry.entryNumber
            ? rows.filter((r) => r.entryNumber === viewingEntry.entryNumber)
            : [viewingEntry];
          const totalDebit = entryLines.reduce((sum, l) => sum + Number(l.debitMinorUnits ?? 0), 0);
          const totalCredit = entryLines.reduce((sum, l) => sum + Number(l.creditMinorUnits ?? 0), 0);
          return (
            <div className="record-detail-subtable-wrap">
              <table className="record-detail-subtable">
                <thead>
                  <tr>
                    <th>Ledger Code</th>
                    <th>Ledger Name</th>
                    <th>Memo</th>
                    <th className="is-num">Debit (TZS)</th>
                    <th className="is-num">Credit (TZS)</th>
                  </tr>
                </thead>
                <tbody>
                  {entryLines.map((line) => (
                    <tr key={line.id}>
                      <td>{line.ledgerCode ? `[${line.ledgerCode}]` : '—'}</td>
                      <td>{line.ledgerName || '—'}</td>
                      <td>{line.memo || '—'}</td>
                      <td className="is-num">{Number(line.debitMinorUnits ?? 0) > 0 ? formatMinorUnits(Number(line.debitMinorUnits)) : '—'}</td>
                      <td className="is-num">{Number(line.creditMinorUnits ?? 0) > 0 ? formatMinorUnits(Number(line.creditMinorUnits)) : '—'}</td>
                    </tr>
                  ))}
                  <tr>
                    <td colSpan={3}><strong>Total</strong></td>
                    <td className="is-num"><strong>{formatMinorUnits(totalDebit)}</strong></td>
                    <td className="is-num"><strong>{formatMinorUnits(totalCredit)}</strong></td>
                  </tr>
                </tbody>
              </table>
            </div>
          );
        })() : undefined}
      />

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
