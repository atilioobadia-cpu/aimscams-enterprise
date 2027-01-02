import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { clickableRowProps } from '../ui/rowClick';
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  Banknote,
  BookOpen,
  ChevronDown,
  ChevronUp,
  DollarSign,
  Download,
  FileText,
  Inbox,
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
  getTellerCashCloseQuote,
  listPendingApprovalTransactions,
  listTransactions,
  type TellerCashCloseQuote,
  type TransactionView,
} from '../api/transactions';
import { useAuth } from '../session/AuthProvider';
import { ActionButton } from '../ui/ActionButton';
import { csvCell } from '../ui/download';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { DatePicker } from '../ui/DatePicker';
import { PageTabs } from '../ui/PageTabs';
import { usePagedRows } from '../ui/Pagination';
import { RowActionsMenu, type RowAction } from '../ui/RowActionsMenu';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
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
  'Transaction number', 'Value date', 'Type', 'Amount (TZS)',
  'Status', 'Reference', 'Source reference', 'Narration', 'Actions',
] as const;
const requestColumns = [
  'Created', 'Transaction number', 'Type', 'Amount (TZS)',
  'Status', 'Requester', 'Actions',
] as const;

type HistoryColumn = typeof historyColumns[number];
type RequestColumn = typeof requestColumns[number];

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

const categoryIcons: Record<string, React.ComponentType<{ size?: number }>> = {
  'Client Transaction': Users,
  'General Ledger': BookOpen,
  'Till Administration': Wallet,
  'Bulk Transaction': Layers,
};

const categoryDescriptions: Record<string, string> = {
  'Client Transaction': 'Record transactions related to an individual member.',
  'General Ledger': 'Record internal entries such as expenses or journal postings.',
  'Till Administration': 'Manage teller till operations like open, close, and transfer.',
  'Bulk Transaction': 'Process multiple member transactions in a single operation.',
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

const typeDescriptions: Record<string, string> = {
  'Shares Deposit': "Add funds to a member's share account.",
  'Shares Withdrawal': "Withdraw funds from a member's share account.",
  'Savings Deposit': "Add funds to a member's savings account.",
  'Savings Withdrawal': "Withdraw funds from a member's savings account.",
  'Loan Repayment': 'Record a payment made towards a loan.',
  'Disburse Loan': 'Release funds for an approved loan.',
  'Loan Provision': 'Post impairment provision for a loan.',
  'Loan Provision Release': 'Release previously booked loan provision.',
  'Loan Interest Accrual': 'Accrue earned interest on an active loan.',
  'Loan Interest Suspense': 'Move overdue loan interest into suspense.',
  'Loan Interest Restore': 'Restore suspended interest to income.',
  'Loan Write Off': 'Write off an unrecoverable loan balance.',
  'Loan Recovery': 'Record recovery against a written-off loan.',
  'Apply Fee / Penalty': 'Apply a fee, penalty, or application charge.',
  'Reverse Fee/Penalty': 'Reverse a previously applied charge.',
  'Loan Application Fee': 'Pay fees for pending loan applications.',
  'Error Correction': 'Correct a previously recorded transaction.',
  'Journal Entry': 'Post balanced debit and credit ledger lines.',
  'Expense Posting': 'Record an operational expense entry.',
  'Income Posting': 'Record non-loan or sundry income.',
  'Fee Application': 'Post general fee charges to ledgers.',
  'Penalty Application': 'Post penalty charges to ledgers.',
  'Reversal': 'Reverse a posted general ledger entry.',
  'Adjustment': 'Post an accounting adjustment entry.',
  'Correction': 'Correct a prior general ledger entry.',
  'Till Opening': 'Open teller till with opening float.',
  'Till Closing': 'Count and close the teller cash drawer.',
  'Till Transfer': 'Transfer cash between tills or vault.',
  'Cash Deposit': 'Deposit cash into the teller till.',
  'Cash Withdrawal': 'Withdraw cash from the teller till.',
  'Bulk Savings Deposit': 'Post deposits across multiple savings accounts.',
  'Bulk Loan Repayment': 'Post repayments across multiple loan accounts.',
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
  const [historyStartDate, setHistoryStartDate] = useState('');
  const [historyEndDate, setHistoryEndDate] = useState('');
  const [requestSearch, setRequestSearch] = useState('');
  const [visibleHistoryColumns, setVisibleHistoryColumns] = useState<Set<string>>(() => new Set(historyColumns));
  const [visibleRequestColumns, setVisibleRequestColumns] = useState<Set<string>>(() => new Set(requestColumns));
  const [selected, setSelected] = useState<TransactionView | null>(null);
  const [action, setAction] = useState<TransactionActionKind | null>(null);
  const [tellerQuote, setTellerQuote] = useState<TellerCashCloseQuote | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    getTellerCashCloseQuote(controller.signal)
      .then((quote) => { if (!controller.signal.aborted) setTellerQuote(quote); })
      .catch(() => { if (!controller.signal.aborted) setTellerQuote(null); });
    return () => controller.abort();
  }, []);

  const history = useTransactionRows(`history:${historySearch}`, () => listTransactions({
    search: historySearch || undefined,
    take: 200,
  }));
  const requests = useTransactionRows(`requests:${requestSearch}`, () => listPendingApprovalTransactions());

  const filteredHistory = useMemo(() => history.rows.filter((row) => {
    if (historyStartDate && row.valueDate < historyStartDate) return false;
    if (historyEndDate && row.valueDate > historyEndDate) return false;
    return true;
  }), [history.rows, historyStartDate, historyEndDate]);

  const filteredRequests = useMemo(
    () => requests.rows.filter((row) => matchesTransactionSearch(row, requestSearch)),
    [requests.rows, requestSearch],
  );

  const historyPaging = usePagedRows(filteredHistory, 'Teller transactions', 'transactions');
  const requestPaging = usePagedRows(filteredRequests, 'Teller requests', 'requests');
  const expanded = categories.find((category) => category.name === expandedCategory);
  const ExpandedCategoryIcon = expanded ? categoryIcons[expanded.name] : null;
  const canCreate = can('transactions.create');

  const branchLabel = user?.branchNames?.[0] || (user?.hasAccessToAllBranches ? 'All Branches' : 'Main Branch');
  const tellerLabel = tellerQuote?.tellerName || user?.name || 'Teller Desk';
  const balanceText = tellerQuote ? `${tellerQuote.currency || 'TZS'} ${formatMinorUnits(tellerQuote.expectedCashMinorUnits)}` : '—';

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

  function exportHistoryCsv() {
    const header = ['Transaction number', 'Value date', 'Type', 'Amount (TZS)', 'Status', 'Reference', 'Source reference', 'Narration'];
    const lines = [
      header.map(csvCell).join(','),
      ...filteredHistory.map((row) => [
        row.number,
        row.valueDate || '',
        row.type,
        formatMinorUnits(row.amountMinorUnits),
        transactionStatusLabel(row.status),
        row.reference || '',
        row.sourceReference || '',
        row.narration || '',
      ].map(csvCell).join(',')),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'teller-history.csv';
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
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
      case 'Amount (TZS)': return formatMinorUnits(row.amountMinorUnits);
      case 'Status': return <span className={`loan-status-pill ${txStatusPillClass(row.status)}`}>{transactionStatusLabel(row.status)}</span>;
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
      case 'Amount (TZS)': return formatMinorUnits(row.amountMinorUnits);
      case 'Status': return <span className={`loan-status-pill ${txStatusPillClass(row.status)}`}>{transactionStatusLabel(row.status)}</span>;
      case 'Requester': {
        const displayName = row.makerName || row.makerUserId || 'User unavailable';
        return (
          <span className="loan-person-cell">
            <span className="loan-avatar-badge" style={{ background: avatarColor(displayName) }} aria-hidden="true">{initialsFor(displayName)}</span>
            <span>{displayName}</span>
          </span>
        );
      }
      case 'Actions': return <RowActionsMenu ariaLabel={`Request actions for ${row.number}`} items={actionItems(row)} />;
      default: return '—';
    }
  }

  const historyColumnCount = historyColumns.filter((column) => visibleHistoryColumns.has(column)).length + 1;
  const requestColumnCount = requestColumns.filter((column) => visibleRequestColumns.has(column)).length + 1;

  return (
    <>
      <div className="shell-heading loans-page-heading teller-page-heading">
        <div className="teller-heading-left">
          <Wallet className="loans-title-icon" size={22} aria-hidden="true" />
          <div>
            <h1>Teller Transaction</h1>
            <div className="teller-heading-meta">
              <span className={`teller-status-indicator ${tellerQuote ? 'is-open' : 'is-closed'}`}>
                {tellerQuote ? 'Open' : 'Ready'}
              </span>
              <span className="teller-heading-dot" aria-hidden="true">·</span>
              <span>{tellerLabel}</span>
              <span className="teller-heading-dot" aria-hidden="true">·</span>
              <span>{branchLabel}</span>
            </div>
          </div>
        </div>
        <div className="teller-heading-metrics">
          <div className="teller-metric">
            <span className="teller-metric-label">Branch status</span>
            <span className="teller-metric-value is-open">Open</span>
          </div>
          <div className="teller-metric">
            <span className="teller-metric-label">Balance</span>
            <span className="teller-metric-value">{balanceText}</span>
          </div>
        </div>
      </div>

      <section className="shell-panel" aria-label="Teller transactions">
        <div className="loan-applications-toolbar">
          <PageTabs
            ariaLabel="Teller workspace"
            className="loan-applications-tabs"
            options={[
              { value: 'new', label: 'New Transaction' },
              { value: 'history', label: 'History' },
              { value: 'requests', label: 'Requests' },
            ]}
            value={tab}
            onChange={(next) => { setTab(next as typeof tab); setExpandedCategory(null); }}
          />
        </div>

        {tab === 'new' && (
          <div className="teller-workspace-body">
            {!canCreate && <p className="transaction-detail-note">Create access required.</p>}

            {!expandedCategory ? (
              <div className="teller-step-block">
                <div className="teller-step-header">
                  <div className="teller-step-title-group">
                    <span className="teller-step-badge">1</span>
                    <h3 className="teller-step-heading">Choose Category</h3>
                  </div>
                  <ChevronUp size={18} className="teller-step-chevron" aria-hidden="true" />
                </div>
                <div className="teller-categories">
                  {categories.map((category) => {
                    const Icon = categoryIcons[category.name];
                    return (
                      <button
                        key={category.name}
                        type="button"
                        disabled={!canCreate}
                        className="teller-category"
                        onClick={() => setExpandedCategory(category.name)}
                      >
                        <span className="teller-icon-tile" aria-hidden="true">
                          {Icon && <Icon size={22} />}
                        </span>
                        <span className="teller-category-name">{category.name}</span>
                        <span className="teller-category-desc">{categoryDescriptions[category.name]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  className="teller-step-header"
                  onClick={() => setExpandedCategory(null)}
                  aria-label="Back to categories"
                >
                  <div className="teller-step-title-group">
                    <span className="teller-step-badge is-selected">1</span>
                    <span className="teller-step-heading is-selected">
                      {ExpandedCategoryIcon && <ExpandedCategoryIcon size={17} />}
                      {expanded?.name}
                    </span>
                  </div>
                  <ChevronDown size={18} className="teller-step-chevron" aria-hidden="true" />
                </button>

                <div className="teller-step-block">
                  <div className="teller-step-header">
                    <div className="teller-step-title-group">
                      <span className="teller-step-badge">2</span>
                      <h3 className="teller-step-heading">Choose Type</h3>
                    </div>
                    <ChevronUp size={18} className="teller-step-chevron" aria-hidden="true" />
                  </div>
                  <div className="teller-types">
                    {expanded?.types.map((type) => {
                      const Icon = typeIcons[type];
                      return (
                        <button
                          key={type}
                          type="button"
                          className="teller-type"
                          onClick={() => {
                            setTransactionType(type);
                            setShowTransaction(true);
                          }}
                        >
                          <span className="teller-type-icon" aria-hidden="true">
                            {Icon && <Icon size={18} />}
                          </span>
                          <span className="teller-type-copy">
                            <span className="teller-type-name">{type}</span>
                            {typeDescriptions[type] && (
                              <span className="teller-type-desc">{typeDescriptions[type]}</span>
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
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
                <span className="clients-search-field">
                  <Search size={16} aria-hidden="true" />
                  <input
                    type="search"
                    name="search-transactions"
                    aria-label="Search transactions"
                    value={historySearch}
                    placeholder="Search transactions"
                    onChange={(event) => setHistorySearch(event.target.value)}
                  />
                </span>
              </label>
              <label className="accounts-filter-date" htmlFor="teller-history-start-date">
                <span>Start date</span>
                <DatePicker id="teller-history-start-date" value={historyStartDate} onChange={setHistoryStartDate} />
              </label>
              <label className="accounts-filter-date" htmlFor="teller-history-end-date">
                <span>End date</span>
                <DatePicker id="teller-history-end-date" value={historyEndDate} onChange={setHistoryEndDate} />
              </label>
              <div className="accounts-filter-actions">
                <ActionButton
                  type="button"
                  icon={<RotateCcw />}
                  className="button-secondary"
                  onClick={() => { setHistorySearch(''); setHistoryStartDate(''); setHistoryEndDate(''); }}
                >
                  Clear filters
                </ActionButton>
                <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={history.reload}>
                  Refresh
                </ActionButton>
                <ActionButton
                  type="button"
                  icon={<Download />}
                  className="button-primary teller-download-btn"
                  disabled={filteredHistory.length === 0}
                  onClick={exportHistoryCsv}
                >
                  Download
                </ActionButton>
                <button
                  type="button"
                  className="button-secondary accounts-columns-toggle"
                  onClick={() => setShowHistoryColumns((value) => !value)}
                  aria-label="Show or hide columns"
                  title="Columns"
                  aria-expanded={showHistoryColumns}
                  aria-controls="teller-history-columns"
                >
                  <TableColumnsSplit size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
            <ColumnVisibilityMenu open={showHistoryColumns} id="teller-history-columns">
              {historyColumns.map((column) => (
                <label key={column} className="clients-column-option">
                  <input type="checkbox" checked={visibleHistoryColumns.has(column)} onChange={() => toggleHistoryColumn(column)} />
                  {column}
                </label>
              ))}
            </ColumnVisibilityMenu>
            <div className="loan-applications-table-wrap">
              <table className="loan-applications-table">
                <caption className="visually-hidden">Teller transactions</caption>
                <thead>
                  <tr>
                    <th scope="col" className="ui-serial-number">S/N</th>
                    {historyColumns.map((column) => (
                      visibleHistoryColumns.has(column) && (
                        <th key={column} scope="col" className={column === 'Amount (TZS)' ? 'loan-money-cell' : undefined}>
                          {column}
                        </th>
                      )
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
                    <tr>
                      <td colSpan={historyColumnCount}>
                        <div className="client-empty-state" role="status">
                          <Inbox size={28} aria-hidden="true" />
                          <span>No data available</span>
                        </div>
                      </td>
                    </tr>
                  ) : historyPaging.visibleRows.map((row, index) => (
                    <tr key={row.id} {...clickableRowProps(() => setSelected(row))}>
                      <td className="ui-serial-number">{(historyPaging.page - 1) * historyPaging.pageSize + index + 1}</td>
                      {historyColumns.filter((column) => visibleHistoryColumns.has(column)).map((column) => (
                        <td key={column} className={column === 'Amount (TZS)' ? 'loan-money-cell' : undefined}>
                          {renderHistoryCell(column, row)}
                        </td>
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
                <span className="clients-search-field">
                  <Search size={16} aria-hidden="true" />
                  <input
                    type="search"
                    name="search-requests"
                    aria-label="Search requests"
                    value={requestSearch}
                    placeholder="Search requests"
                    onChange={(event) => setRequestSearch(event.target.value)}
                  />
                </span>
              </label>
              <div className="accounts-filter-actions">
                <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={() => setRequestSearch('')}>
                  Clear filters
                </ActionButton>
                <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={requests.reload}>
                  Refresh
                </ActionButton>
                <button
                  type="button"
                  className="button-secondary accounts-columns-toggle"
                  onClick={() => setShowRequestColumns((value) => !value)}
                  aria-label="Show or hide columns"
                  title="Columns"
                  aria-expanded={showRequestColumns}
                  aria-controls="teller-request-columns"
                >
                  <TableColumnsSplit size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
            <ColumnVisibilityMenu open={showRequestColumns} id="teller-request-columns">
              {requestColumns.map((column) => (
                <label key={column} className="clients-column-option">
                  <input type="checkbox" checked={visibleRequestColumns.has(column)} onChange={() => toggleRequestColumn(column)} />
                  {column}
                </label>
              ))}
            </ColumnVisibilityMenu>
            <div className="loan-applications-table-wrap">
              <table className="loan-applications-table">
                <caption className="visually-hidden">Teller transactions</caption>
                <thead>
                  <tr>
                    <th scope="col" className="ui-serial-number">S/N</th>
                    {requestColumns.map((column) => (
                      visibleRequestColumns.has(column) && (
                        <th key={column} scope="col" className={column === 'Amount (TZS)' ? 'loan-money-cell' : undefined}>
                          {column}
                        </th>
                      )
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
                    <tr>
                      <td colSpan={requestColumnCount}>
                        <div className="client-empty-state" role="status">
                          <Inbox size={28} aria-hidden="true" />
                          <span>No data available</span>
                        </div>
                      </td>
                    </tr>
                  ) : requestPaging.visibleRows.map((row, index) => (
                    <tr key={row.id} {...clickableRowProps(() => setSelected(row))}>
                      <td className="ui-serial-number">{(requestPaging.page - 1) * requestPaging.pageSize + index + 1}</td>
                      {requestColumns.filter((column) => visibleRequestColumns.has(column)).map((column) => (
                        <td key={column} className={column === 'Amount (TZS)' ? 'loan-money-cell' : undefined}>
                          {renderRequestCell(column, row)}
                        </td>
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
