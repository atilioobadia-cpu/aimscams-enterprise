import { useMemo, useState, type ReactNode } from 'react';
import {
  AlertCircle,
  Banknote,
  ChevronDown,
  Download,
  Inbox,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  TableColumnsSplit,
} from 'lucide-react';
import { listTransactions, submitTransaction, type TransactionView } from '../api/transactions';
import { useAuth } from '../session/AuthProvider';
import { ActionButton } from '../ui/ActionButton';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { DatePicker } from '../ui/DatePicker';
import { notify } from '../ui/notify';
import { usePagedRows } from '../ui/Pagination';
import { PopupSelect } from '../ui/PopupSelect';
import { RowActionsMenu, type RowAction } from '../ui/RowActionsMenu';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import {
  availableTransactionActions,
  formatMinorUnits,
  matchesTransactionSearch,
  transactionStatusLabel,
  TransactionActionDialog,
  TransactionDetailDialog,
  TRANSACTION_STATUS_OPTIONS,
  TRANSACTION_TYPES,
  useTransactionRows,
  type TransactionActionKind,
} from './TransactionActionDialog';
import '../accounts/loan-applications.css';
import './transaction-workflow.css';

const ALL_COLUMNS = [
  'Date',
  'Session Date',
  'Member Name',
  'Transaction Number',
  'Account Number',
  'Type',
  'Amount (TZS)',
  'Transaction Status',
  'Transaction Reference ID',
  'Product Name',
  'Source',
  'Comment',
  'User',
  'Actions',
] as const;

type TransactionColumn = typeof ALL_COLUMNS[number];

const TYPE_OPTIONS = [
  { value: '', label: 'All types' },
  ...TRANSACTION_TYPES.map((type) => ({ value: type, label: type })),
];

const AVATAR_PALETTE = [
  '#087bb5',
  '#0369a1',
  '#1d4ed8',
  '#2563eb',
  '#0284c7',
  '#4f46e5',
  '#334155',
  '#0e7490',
];

function avatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
}

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'US';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function txStatusPillClass(status: string): string {
  const normalized = status.trim().toUpperCase();
  if (normalized === 'POSTED') return 'is-active';
  if (normalized === 'PENDING_APPROVAL' || normalized === 'DRAFT') return 'is-pending';
  if (normalized === 'REJECTED') return 'is-rejected';
  if (normalized === 'REVERSED') return 'is-closed';
  return 'is-neutral';
}

function escapeCsvCell(value: string): string {
  const needsQuote = /[",\n\r]/.test(value);
  const safe = value.replace(/"/g, '""');
  return needsQuote ? `"${safe}"` : safe;
}

export default function AllTransactionsPage() {
  const { can, user } = useAuth();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showExtraFilters, setShowExtraFilters] = useState(false);
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(() => new Set(ALL_COLUMNS));
  const [selected, setSelected] = useState<TransactionView | null>(null);
  const [action, setAction] = useState<TransactionActionKind | null>(null);
  const [submittingDrafts, setSubmittingDrafts] = useState(false);

  const listKey = [search, statusFilter, typeFilter, startDate, endDate].join('|');
  const transactions = useTransactionRows(listKey, () => listTransactions({
    search: search || undefined,
    status: statusFilter || undefined,
    type: typeFilter || undefined,
    take: 200,
  }));

  const unpostedRows = useMemo(
    () => transactions.rows.filter((row) => row.status === 'DRAFT' || row.status === 'PENDING_APPROVAL'),
    [transactions.rows],
  );
  const draftRows = useMemo(
    () => transactions.rows.filter((row) => row.status === 'DRAFT'),
    [transactions.rows],
  );

  const filteredRows = useMemo(() => transactions.rows.filter((row) => {
    if (!matchesTransactionSearch(row, search)) return false;
    if (startDate && row.valueDate < startDate) return false;
    if (endDate && row.valueDate > endDate) return false;
    return true;
  }), [transactions.rows, search, startDate, endDate]);

  const { page, pageSize, visibleRows, pagination } = usePagedRows(filteredRows, 'All transactions', 'transactions');

  function toggleColumn(column: string) {
    setVisibleColumns((previous) => {
      const next = new Set(previous);
      if (next.has(column)) next.delete(column); else next.add(column);
      return next;
    });
  }

  function clearFilters() {
    setSearch('');
    setStatusFilter('');
    setTypeFilter('');
    setStartDate('');
    setEndDate('');
  }

  function completeAction() {
    setAction(null);
    setSelected(null);
    transactions.reload();
  }

  function exportCsv() {
    const header = [
      'Date', 'Session Date', 'Transaction Number', 'Type', 'Amount (TZS)',
      'Status', 'Reference', 'Source', 'Comment', 'User',
    ];
    const lines = [
      header.map(escapeCsvCell).join(','),
      ...filteredRows.map((row) => [
        row.valueDate || '',
        row.createdAt ? row.createdAt.slice(0, 10) : '',
        row.number,
        row.type,
        formatMinorUnits(row.amountMinorUnits),
        transactionStatusLabel(row.status),
        row.reference || '',
        row.sourceReference || '',
        row.narration || '',
        row.makerName || row.makerUserId || '',
      ].map(escapeCsvCell).join(',')),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'transactions.csv';
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function handleSubmitDrafts() {
    if (draftRows.length === 0) return;
    setSubmittingDrafts(true);
    let succeeded = 0;
    let failed = 0;
    for (const draft of draftRows) {
      try {
        await submitTransaction(draft.id);
        succeeded += 1;
      } catch {
        failed += 1;
      }
    }
    setSubmittingDrafts(false);
    if (succeeded > 0) {
      notify.success({ title: 'Drafts submitted', message: `${succeeded} draft transaction(s) submitted for approval.` });
    }
    if (failed > 0) {
      notify.error({ title: 'Some submissions failed', message: `${failed} draft transaction(s) could not be submitted.` });
    }
    transactions.reload();
  }

  function renderCell(column: TransactionColumn, row: TransactionView): ReactNode {
    switch (column) {
      case 'Date': return row.valueDate || '—';
      case 'Session Date': return row.createdAt ? row.createdAt.slice(0, 10) : '—';
      case 'Member Name': return '—';
      case 'Transaction Number': return row.number;
      case 'Account Number': return '—';
      case 'Type': return row.type;
      case 'Amount (TZS)': return formatMinorUnits(row.amountMinorUnits);
      case 'Transaction Status': return <span className={`loan-status-pill ${txStatusPillClass(row.status)}`}>{transactionStatusLabel(row.status)}</span>;
      case 'Transaction Reference ID': return row.reference || '—';
      case 'Product Name': return '—';
      case 'Source': return row.sourceReference || '—';
      case 'Comment': return row.narration || '—';
      case 'User': {
        const displayName = row.makerName || row.makerUserId;
        if (!displayName) return '—';
        return (
          <span className="loan-person-cell">
            <span className="loan-avatar-badge" style={{ background: avatarColor(displayName) }} aria-hidden="true">{initialsFor(displayName)}</span>
            <span>{displayName}</span>
          </span>
        );
      }
      case 'Actions': {
        const available = availableTransactionActions(row, can, user?.id ?? null);
        const items: RowAction[] = [
          { ariaLabel: `View ${row.number}`, label: 'View details', onSelect: () => setSelected(row) },
          ...available.map((kind): RowAction => ({
            ariaLabel: `${kind} ${row.number}`,
            label: kind === 'approve' ? 'Approve' : kind === 'reject' ? 'Reject with reason' : 'Request reversal',
            onSelect: () => { setSelected(row); setAction(kind); },
          })),
        ];
        return <RowActionsMenu ariaLabel={`Actions for ${row.number}`} items={items} />;
      }
      default: return '—';
    }
  }

  const visibleColumnCount = ALL_COLUMNS.filter((column) => visibleColumns.has(column)).length + 1;

  return (
    <>
      {unpostedRows.length > 0 && (
        <div className="transactions-unposted-banner" role="status">
          <div className="transactions-unposted-copy">
            <AlertCircle size={18} aria-hidden="true" />
            <span>
              <strong>{unpostedRows.length}</strong> transaction(s) are not yet posted to accounting
              {draftRows.length > 0 ? ` (${draftRows.length} draft)` : ''}. Review or submit them to keep balances in sync.
            </span>
          </div>
          {draftRows.length > 0 && can('transactions.create') ? (
            <ActionButton
              type="button"
              icon={<Send />}
              className="transactions-banner-btn"
              disabled={submittingDrafts}
              onClick={() => { void handleSubmitDrafts(); }}
            >
              {submittingDrafts ? 'Submitting…' : 'Submit Drafts'}
            </ActionButton>
          ) : (
            <ActionButton
              type="button"
              icon={<RefreshCw />}
              className="transactions-banner-btn"
              onClick={() => setStatusFilter('PENDING_APPROVAL')}
            >
              View Pending
            </ActionButton>
          )}
        </div>
      )}

      <div className="shell-heading loans-page-heading">
        <div>
          <h1>
            <Banknote className="loans-title-icon" size={22} aria-hidden="true" />
            Transactions
          </h1>
        </div>
        <div className="accounts-heading-actions">
          <ActionButton
            type="button"
            icon={<Download />}
            className="accounts-outline-action"
            disabled={filteredRows.length === 0}
            onClick={exportCsv}
          >
            Export CSV
          </ActionButton>
          <ActionButton
            type="button"
            icon={<RefreshCw />}
            className="accounts-outline-action"
            onClick={transactions.reload}
          >
            Refresh
          </ActionButton>
        </div>
      </div>

      <section className="shell-panel" aria-label="All transactions">
        <div className="clients-filters accounts-list-filters all-transaction-filters accounts-compact-filters">
          <label className="clients-search accounts-search">
            <span className="accounts-filter-label">Search</span>
            <span className="clients-search-field">
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                name="search-all-transactions"
                aria-label="Search all transactions"
                value={search}
                placeholder="Search transactions"
                onChange={(e) => setSearch(e.target.value)}
              />
            </span>
          </label>
          <label className="accounts-filter-date" htmlFor="all-transactions-start-date">
            <span>Start date</span>
            <DatePicker id="all-transactions-start-date" value={startDate} onChange={setStartDate} />
          </label>
          <label className="accounts-filter-date" htmlFor="all-transactions-end-date">
            <span>End date</span>
            <DatePicker id="all-transactions-end-date" value={endDate} onChange={setEndDate} />
          </label>
          <PopupSelect
            ariaLabel="Transaction status filter"
            label="Transaction Status"
            value={statusFilter}
            options={TRANSACTION_STATUS_OPTIONS}
            onChange={setStatusFilter}
            floatingMenu
          />
          <div className="accounts-filter-actions">
            <button
              type="button"
              className={`savings-add-filters-btn${showExtraFilters || typeFilter ? ' is-active' : ''}`}
              aria-expanded={showExtraFilters}
              onClick={() => setShowExtraFilters((current) => !current)}
            >
              <span>+ Add Filters</span>
              <ChevronDown size={14} aria-hidden="true" />
            </button>
            <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={clearFilters}>
              Clear filters
            </ActionButton>
            <button
              type="button"
              className="button-secondary accounts-columns-toggle"
              onClick={() => setShowColumnMenu((value) => !value)}
              aria-label="Show or hide columns"
              title="Columns"
              aria-expanded={showColumnMenu}
              aria-controls="all-transaction-columns"
            >
              <TableColumnsSplit size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
        {showExtraFilters && (
          <div className="savings-extra-filters">
            <PopupSelect
              ariaLabel="Transaction type filter"
              label="Transaction Type"
              value={typeFilter}
              options={TYPE_OPTIONS}
              onChange={setTypeFilter}
              floatingMenu
            />
          </div>
        )}
        <ColumnVisibilityMenu open={showColumnMenu} id="all-transaction-columns">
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
                {ALL_COLUMNS.map((column) => (
                  visibleColumns.has(column) && (
                    <th key={column} scope="col" className={column === 'Amount (TZS)' ? 'loan-money-cell' : undefined}>
                      {column}
                    </th>
                  )
                ))}
              </tr>
            </thead>
            <tbody>
              {transactions.loading ? (
                <tr><td colSpan={visibleColumnCount}><LoadingState label="Loading transactions…" /></td></tr>
              ) : transactions.forbidden ? (
                <tr><td colSpan={visibleColumnCount}><ForbiddenState message="You do not have access to transaction records." /></td></tr>
              ) : transactions.error ? (
                <tr><td colSpan={visibleColumnCount}><ErrorState message={transactions.error} onRetry={transactions.reload} /></td></tr>
              ) : visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={visibleColumnCount}>
                    <div className="client-empty-state" role="status">
                      <Inbox size={28} aria-hidden="true" />
                      <span>No data available</span>
                    </div>
                  </td>
                </tr>
              ) : visibleRows.map((row, index) => (
                <tr key={row.id} onClick={() => setSelected(row)}>
                  <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                  {ALL_COLUMNS.filter((column) => visibleColumns.has(column)).map((column) => (
                    <td key={column} className={column === 'Amount (TZS)' ? 'loan-money-cell' : undefined}>
                      {renderCell(column, row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {pagination}
        </div>
      </section>

      {selected && !action && (
        <TransactionDetailDialog
          transaction={selected}
          onClose={() => setSelected(null)}
          onAction={(kind) => setAction(kind)}
        />
      )}
      {selected && action && (
        <TransactionActionDialog
          kind={action}
          transaction={selected}
          onClose={() => setAction(null)}
          onComplete={completeAction}
        />
      )}
    </>
  );
}
