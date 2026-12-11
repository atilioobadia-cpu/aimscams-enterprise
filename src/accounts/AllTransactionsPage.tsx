import { useMemo, useState, type ReactNode } from 'react';
import { RotateCcw, Search, TableColumnsSplit } from 'lucide-react';
import { listTransactions, type TransactionView } from '../api/transactions';
import { useAuth } from '../session/AuthProvider';
import { ActionButton } from '../ui/ActionButton';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { DatePicker } from '../ui/DatePicker';
import { PopupSelect } from '../ui/PopupSelect';
import { usePagedRows } from '../ui/Pagination';
import { RowActionsMenu, type RowAction } from '../ui/RowActionsMenu';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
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
  'Amount (TZS minor units)',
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

export default function AllTransactionsPage() {
  const { can, user } = useAuth();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(() => new Set(ALL_COLUMNS));
  const [selected, setSelected] = useState<TransactionView | null>(null);
  const [action, setAction] = useState<TransactionActionKind | null>(null);

  const listKey = [search, statusFilter, typeFilter, startDate, endDate].join('|');
  const transactions = useTransactionRows(listKey, () => listTransactions({
    search: search || undefined,
    status: statusFilter || undefined,
    type: typeFilter || undefined,
    take: 200,
  }));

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

  function renderCell(column: TransactionColumn, row: TransactionView): ReactNode {
    switch (column) {
      case 'Date': return row.valueDate || '—';
      case 'Session Date': return row.createdAt ? row.createdAt.slice(0, 10) : '—';
      case 'Member Name': return '—';
      case 'Transaction Number': return row.number;
      case 'Account Number': return '—';
      case 'Type': return row.type;
      case 'Amount (TZS minor units)': return formatMinorUnits(row.amountMinorUnits);
      case 'Transaction Status': return <span className="transaction-status">{transactionStatusLabel(row.status)}</span>;
      case 'Transaction Reference ID': return row.reference || '—';
      case 'Product Name': return '—';
      case 'Source': return row.sourceReference || '—';
      case 'Comment': return row.narration || '—';
      case 'User': return row.makerUserId || '—';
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
      <div className="shell-heading">
        <div>
          <h1>All transactions</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label="All transactions">
        <div className="clients-filters accounts-list-filters all-transaction-filters accounts-compact-filters">
          <label className="clients-search accounts-search">
            <span className="accounts-filter-label">Search</span>
            <span className="clients-search-field"><Search size={16} aria-hidden="true" /><input type="search" name="search-all-transactions" aria-label="Search all transactions" value={search} placeholder="Search transactions" onChange={(event) => setSearch(event.target.value)} /></span>
          </label>
          <PopupSelect ariaLabel="Status filter" label="Status" value={statusFilter} options={TRANSACTION_STATUS_OPTIONS} onChange={setStatusFilter} floatingMenu />
          <PopupSelect ariaLabel="Transaction type filter" label="Type" value={typeFilter} options={TYPE_OPTIONS} onChange={setTypeFilter} floatingMenu />
          <label className="accounts-filter-date" htmlFor="all-transactions-start-date"><span>Start date</span>
            <DatePicker id="all-transactions-start-date" value={startDate} onChange={setStartDate} />
          </label>
          <label className="accounts-filter-date" htmlFor="all-transactions-end-date"><span>End date</span>
            <DatePicker id="all-transactions-end-date" value={endDate} onChange={setEndDate} />
          </label>
          <div className="accounts-filter-actions">
          <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={clearFilters}>Clear filters</ActionButton>
          <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={transactions.reload}>Refresh</ActionButton>
          <button type="button" className="button-secondary accounts-columns-toggle" onClick={() => setShowColumnMenu((value) => !value)} aria-label="Show or hide columns" title="Columns" aria-expanded={showColumnMenu} aria-controls="all-transaction-columns">
            <TableColumnsSplit size={16} aria-hidden="true" />
          </button>
          </div>
        </div>
        <ColumnVisibilityMenu open={showColumnMenu} id="all-transaction-columns">
          {ALL_COLUMNS.map((column) => <label key={column} className="clients-column-option"><input type="checkbox" checked={visibleColumns.has(column)} onChange={() => toggleColumn(column)} />{column}</label>)}
        </ColumnVisibilityMenu>
        <div className="loan-applications-table-wrap">
          <table className="loan-applications-table">
            <thead>
              <tr>
                <th scope="col" className="ui-serial-number">S/N</th>
                {ALL_COLUMNS.map((column) => (
                  visibleColumns.has(column) && <th key={column} scope="col">{column}</th>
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
                <tr><td colSpan={visibleColumnCount}><EmptyState title="No transactions found" description="Adjust the filters or upload a transaction batch." /></td></tr>
              ) : visibleRows.map((row, index) => (
                <tr key={row.id} onClick={() => setSelected(row)}>
                  <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                  {ALL_COLUMNS.filter((column) => visibleColumns.has(column)).map((column) => (
                    <td key={column}>{renderCell(column, row)}</td>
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
