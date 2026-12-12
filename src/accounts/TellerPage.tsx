import { useMemo, useState, type ReactNode } from 'react';
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  Banknote,
  BookOpen,
  DollarSign,
  FileText,
  Layers,
  Package,
  PiggyBank,
  Receipt,
  RotateCcw,
  Search,
  Settings,
  TableColumnsSplit,
  Undo2,
  Users,
  Wallet,
} from 'lucide-react';
import {
  listPendingApprovalTransactions,
  listTransactions,
  type TransactionView,
} from '../api/transactions';
import { useAuth } from '../session/AuthProvider';
import { ActionButton } from '../ui/ActionButton';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { PageTabs } from '../ui/PageTabs';
import { usePagedRows } from '../ui/Pagination';
import { RowActionsMenu, type RowAction } from '../ui/RowActionsMenu';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import TransactionDialog from './TransactionDialog';
import {
  availableTransactionActions,
  formatDateTime,
  formatMinorUnits,
  matchesTransactionSearch,
  transactionStatusLabel,
  TransactionActionDialog,
  TransactionDetailDialog,
  useTransactionRows,
  type TransactionActionKind,
} from './TransactionActionDialog';
import '../accounts/loan-applications.css';
import '../accounts/teller.css';
import './transaction-workflow.css';

const historyColumns = [
  'Transaction number', 'Value date', 'Type', 'Amount (TZS minor units)',
  'Status', 'Reference', 'Source reference', 'Narration', 'Actions',
] as const;
const requestColumns = [
  'Created', 'Transaction number', 'Type', 'Amount (TZS minor units)',
  'Status', 'Requester', 'Actions',
] as const;

type HistoryColumn = typeof historyColumns[number];
type RequestColumn = typeof requestColumns[number];

const categoryIcons: Record<string, React.ComponentType<{ size?: number }>> = {
  'Client Transaction': Users,
  'General Ledger': BookOpen,
  'Till Administration': Wallet,
  'Bulk Transaction': Layers,
};

const typeIcons: Record<string, React.ComponentType<{ size?: number }>> = {
  'Shares Deposit': ArrowDownToLine,
  'Shares Withdrawal': ArrowUpFromLine,
  'Savings Deposit': PiggyBank,
  'Savings Withdrawal': ArrowUpFromLine,
  'Loan Repayment': Banknote,
  'Disburse Loan': DollarSign,
  'Loan Provision': Banknote,
  'Loan Provision Release': RotateCcw,
  'Loan Interest Accrual': DollarSign,
  'Loan Interest Suspense': RotateCcw,
  'Loan Interest Restore': RotateCcw,
  'Loan Write Off': FileText,
  'Loan Recovery': Banknote,
  'Apply Fee / Penalty': Receipt,
  'Reverse Fee/Penalty': Undo2,
  'Loan Application Fee': FileText,
  'Error Correction': Settings,
  'Journal Entry': BookOpen,
  'Expense Posting': ArrowUpFromLine,
  'Income Posting': ArrowDownToLine,
  'Fee Application': Receipt,
  'Penalty Application': Receipt,
  'Reversal': Undo2,
  'Adjustment': Settings,
  'Correction': Settings,
  'Till Opening': Wallet,
  'Till Closing': Wallet,
  'Till Transfer': ArrowLeftRight,
  'Cash Deposit': ArrowDownToLine,
  'Cash Withdrawal': ArrowUpFromLine,
  'Bulk Savings Deposit': Package,
  'Bulk Loan Repayment': Package,
};

const categories = [
  { name: 'Client Transaction', types: ['Shares Deposit', 'Shares Withdrawal', 'Savings Deposit', 'Savings Withdrawal', 'Loan Repayment', 'Disburse Loan', 'Loan Provision', 'Loan Provision Release', 'Loan Interest Accrual', 'Loan Interest Suspense', 'Loan Interest Restore', 'Loan Write Off', 'Loan Recovery', 'Apply Fee / Penalty', 'Reverse Fee/Penalty', 'Loan Application Fee', 'Error Correction'] },
  { name: 'General Ledger', types: ['Journal Entry', 'Expense Posting', 'Income Posting', 'Fee Application', 'Penalty Application', 'Reversal', 'Adjustment', 'Correction'] },
  { name: 'Till Administration', types: ['Till Opening', 'Till Closing', 'Till Transfer', 'Cash Deposit', 'Cash Withdrawal'] },
  { name: 'Bulk Transaction', types: ['Bulk Savings Deposit', 'Bulk Loan Repayment'] },
];

export default function TellerPage() {
  const { can, user } = useAuth();
  const [tab, setTab] = useState<'new' | 'history' | 'requests'>('new');
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);
  const [showTransaction, setShowTransaction] = useState(false);
  const [transactionType, setTransactionType] = useState<string | null>(null);
  const [showHistoryColumns, setShowHistoryColumns] = useState(false);
  const [showRequestColumns, setShowRequestColumns] = useState(false);
  const [historySearch, setHistorySearch] = useState('');
  const [requestSearch, setRequestSearch] = useState('');
  const [visibleHistoryColumns, setVisibleHistoryColumns] = useState<Set<string>>(() => new Set(historyColumns));
  const [visibleRequestColumns, setVisibleRequestColumns] = useState<Set<string>>(() => new Set(requestColumns));
  const [selected, setSelected] = useState<TransactionView | null>(null);
  const [action, setAction] = useState<TransactionActionKind | null>(null);

  const history = useTransactionRows(`history:${historySearch}`, () => listTransactions({
    search: historySearch || undefined,
    take: 200,
  }));
  const requests = useTransactionRows(`requests:${requestSearch}`, () => listPendingApprovalTransactions());

  const filteredRequests = useMemo(
    () => requests.rows.filter((row) => matchesTransactionSearch(row, requestSearch)),
    [requests.rows, requestSearch],
  );

  const historyPaging = usePagedRows(history.rows, 'Teller transactions', 'transactions');
  const requestPaging = usePagedRows(filteredRequests, 'Teller requests', 'requests');
  const expanded = categories.find((category) => category.name === expandedCategory);
  const canCreate = can('transactions.create');

  function toggleHistoryColumn(column: string) {
    setVisibleHistoryColumns((previous) => {
      const next = new Set(previous);
      if (next.has(column)) next.delete(column); else next.add(column);
      return next;
    });
  }

  function toggleRequestColumn(column: string) {
    setVisibleRequestColumns((previous) => {
      const next = new Set(previous);
      if (next.has(column)) next.delete(column); else next.add(column);
      return next;
    });
  }

  function completeAction() {
    setAction(null);
    setSelected(null);
    history.reload();
    requests.reload();
  }

  function actionItems(row: TransactionView): RowAction[] {
    const available = availableTransactionActions(row, can, user?.id ?? null);
    return [
      { ariaLabel: `View ${row.number}`, label: 'View details', onSelect: () => setSelected(row) },
      ...available.map((kind): RowAction => ({
        ariaLabel: `${kind} ${row.number}`,
        label: kind === 'approve' ? 'Approve' : kind === 'reject' ? 'Reject with reason' : 'Request reversal',
        onSelect: () => { setSelected(row); setAction(kind); },
      })),
    ];
  }

  function renderHistoryCell(column: HistoryColumn, row: TransactionView): ReactNode {
    switch (column) {
      case 'Transaction number': return row.number;
      case 'Value date': return row.valueDate || '—';
      case 'Type': return row.type;
      case 'Amount (TZS minor units)': return formatMinorUnits(row.amountMinorUnits);
      case 'Status': return <span className="transaction-status">{transactionStatusLabel(row.status)}</span>;
      case 'Reference': return row.reference || '—';
      case 'Source reference': return row.sourceReference || '—';
      case 'Narration': return row.narration || '—';
      case 'Actions': return <RowActionsMenu ariaLabel={`History actions for ${row.number}`} items={actionItems(row)} />;
      default: return '—';
    }
  }

  function renderRequestCell(column: RequestColumn, row: TransactionView): ReactNode {
    switch (column) {
      case 'Created': return formatDateTime(row.createdAt);
      case 'Transaction number': return row.number;
      case 'Type': return row.type;
      case 'Amount (TZS minor units)': return formatMinorUnits(row.amountMinorUnits);
      case 'Status': return <span className="transaction-status">{transactionStatusLabel(row.status)}</span>;
      case 'Requester': return row.makerUserId || '—';
      case 'Actions': return <RowActionsMenu ariaLabel={`Request actions for ${row.number}`} items={actionItems(row)} />;
      default: return '—';
    }
  }

  const historyColumnCount = historyColumns.filter((column) => visibleHistoryColumns.has(column)).length + 1;
  const requestColumnCount = requestColumns.filter((column) => visibleRequestColumns.has(column)).length + 1;

  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>Teller transactions</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label="Teller transactions">
        <div className="loan-applications-toolbar">
          <PageTabs
            ariaLabel="Teller workspace"
            options={[{ value: 'new', label: 'New Transaction' }, { value: 'history', label: 'History' }, { value: 'requests', label: 'Requests' }]}
            value={tab}
            onChange={(next) => { setTab(next as typeof tab); setExpandedCategory(null); }}
          />
        </div>

        {tab === 'new' && (
          <div style={{ padding: 'var(--space-3) var(--space-4)' }}>
            {!canCreate && <p className="transaction-detail-note">Create access required.</p>}
            {!expandedCategory ? (
              <>
                <h3 style={{ margin: '0 0 var(--space-3)', color: 'var(--color-text)', fontSize: 'var(--font-size-base)', fontWeight: 600 }}>Choose Category</h3>
                <div className="teller-categories">
                  {categories.map((category) => {
                    const Icon = categoryIcons[category.name];
                    return (
                      <button key={category.name} type="button" disabled={!canCreate} className="teller-category" onClick={() => setExpandedCategory(category.name)}>
                        {Icon && <Icon size={24} />}
                        <span className="teller-category-name">{category.name}</span>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <>
                <div className="teller-back-bar">
                  <button type="button" className="button-secondary" onClick={() => { setExpandedCategory(null); }}>Back to categories</button>
                  <h3>{expanded?.name}</h3>
                </div>
                <div className="teller-types">
                  {expanded?.types.map((type) => {
                    const Icon = typeIcons[type];
                    return (
                      <button key={type} type="button" className="teller-type" onClick={() => {
                        setTransactionType(type);
                        setShowTransaction(true);
                      }}>
                        {Icon && <Icon size={20} />}
                        <span className="teller-type-name">{type}</span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {tab === 'history' && (
          <>
            <div className="clients-filters accounts-list-filters teller-list-filters accounts-compact-filters">
              <label className="clients-search accounts-search">
                <span className="accounts-filter-label">Search</span>
                <span className="clients-search-field"><Search size={16} aria-hidden="true" /><input type="search" name="search-transactions" aria-label="Search transactions" value={historySearch} placeholder="Search transactions" onChange={(event) => setHistorySearch(event.target.value)} /></span>
              </label>
              <div className="accounts-filter-actions">
              <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={() => setHistorySearch('')}>Clear filters</ActionButton>
              <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={history.reload}>Refresh</ActionButton>
              <button type="button" className="button-secondary accounts-columns-toggle" onClick={() => setShowHistoryColumns((value) => !value)} aria-label="Show or hide columns" title="Columns" aria-expanded={showHistoryColumns} aria-controls="teller-history-columns">
                <TableColumnsSplit size={16} aria-hidden="true" />
              </button>
              </div>
            </div>
            <ColumnVisibilityMenu open={showHistoryColumns} id="teller-history-columns">
              {historyColumns.map((column) => <label key={column} className="clients-column-option"><input type="checkbox" checked={visibleHistoryColumns.has(column)} onChange={() => toggleHistoryColumn(column)} />{column}</label>)}
            </ColumnVisibilityMenu>
            <div className="loan-applications-table-wrap">
              <table className="loan-applications-table">
                <thead>
                  <tr>
                    <th scope="col" className="ui-serial-number">S/N</th>
                    {historyColumns.map((column) => (
                      visibleHistoryColumns.has(column) && <th key={column} scope="col">{column}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {history.loading ? (
                    <tr><td colSpan={historyColumnCount}><LoadingState label="Loading transaction history…" /></td></tr>
                  ) : history.forbidden ? (
                    <tr><td colSpan={historyColumnCount}><ForbiddenState message="You do not have access to transaction records." /></td></tr>
                  ) : history.error ? (
                    <tr><td colSpan={historyColumnCount}><ErrorState message={history.error} onRetry={history.reload} /></td></tr>
                  ) : historyPaging.visibleRows.length === 0 ? (
                    <tr><td colSpan={historyColumnCount}><EmptyState title="No transactions found" /></td></tr>
                  ) : historyPaging.visibleRows.map((row, index) => (
                    <tr key={row.id} onClick={() => setSelected(row)}>
                      <td className="ui-serial-number">{(historyPaging.page - 1) * historyPaging.pageSize + index + 1}</td>
                      {historyColumns.filter((column) => visibleHistoryColumns.has(column)).map((column) => (
                        <td key={column}>{renderHistoryCell(column, row)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              {historyPaging.pagination}
            </div>
          </>
        )}

        {tab === 'requests' && (
          <>
            <div className="clients-filters accounts-list-filters teller-list-filters accounts-compact-filters">
              <label className="clients-search accounts-search">
                <span className="accounts-filter-label">Search</span>
                <span className="clients-search-field"><Search size={16} aria-hidden="true" /><input type="search" name="search-requests" aria-label="Search requests" value={requestSearch} placeholder="Search requests" onChange={(event) => setRequestSearch(event.target.value)} /></span>
              </label>
              <div className="accounts-filter-actions">
              <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={() => setRequestSearch('')}>Clear filters</ActionButton>
              <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={requests.reload}>Refresh</ActionButton>
              <button type="button" className="button-secondary accounts-columns-toggle" onClick={() => setShowRequestColumns((value) => !value)} aria-label="Show or hide columns" title="Columns" aria-expanded={showRequestColumns} aria-controls="teller-request-columns">
                <TableColumnsSplit size={16} aria-hidden="true" />
              </button>
              </div>
            </div>
            <ColumnVisibilityMenu open={showRequestColumns} id="teller-request-columns">
              {requestColumns.map((column) => <label key={column} className="clients-column-option"><input type="checkbox" checked={visibleRequestColumns.has(column)} onChange={() => toggleRequestColumn(column)} />{column}</label>)}
            </ColumnVisibilityMenu>
            <div className="loan-applications-table-wrap">
              <table className="loan-applications-table">
                <thead>
                  <tr>
                    <th scope="col" className="ui-serial-number">S/N</th>
                    {requestColumns.map((column) => (
                      visibleRequestColumns.has(column) && <th key={column} scope="col">{column}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {requests.loading ? (
                    <tr><td colSpan={requestColumnCount}><LoadingState label="Loading requests…" /></td></tr>
                  ) : requests.forbidden ? (
                    <tr><td colSpan={requestColumnCount}><ForbiddenState message="You do not have access to transaction requests." /></td></tr>
                  ) : requests.error ? (
                    <tr><td colSpan={requestColumnCount}><ErrorState message={requests.error} onRetry={requests.reload} /></td></tr>
                  ) : requestPaging.visibleRows.length === 0 ? (
                    <tr><td colSpan={requestColumnCount}><EmptyState title="No pending requests found" /></td></tr>
                  ) : requestPaging.visibleRows.map((row, index) => (
                    <tr key={row.id} onClick={() => setSelected(row)}>
                      <td className="ui-serial-number">{(requestPaging.page - 1) * requestPaging.pageSize + index + 1}</td>
                      {requestColumns.filter((column) => visibleRequestColumns.has(column)).map((column) => (
                        <td key={column}>{renderRequestCell(column, row)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              {requestPaging.pagination}
            </div>
          </>
        )}
      </section>
      {showTransaction && transactionType && (
        <TransactionDialog
          type={transactionType}
          onClose={() => { setShowTransaction(false); setTransactionType(null); }}
          onPosted={() => { setShowTransaction(false); setTransactionType(null); history.reload(); requests.reload(); }}
        />
      )}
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
