import { useMemo, useState, type ReactNode } from 'react';
import { RotateCcw, Search, TableColumnsSplit } from 'lucide-react';
import { listPendingApprovalTransactions, listTransactions, type TransactionView } from '../api/transactions';
import { useAuth } from '../session/AuthProvider';
import { ActionButton } from '../ui/ActionButton';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { PageTabs } from '../ui/PageTabs';
import { usePagedRows } from '../ui/Pagination';
import { RowActionsMenu, type RowAction } from '../ui/RowActionsMenu';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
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
import './requests-page.css';
import './transaction-workflow.css';

const ALL_COLUMNS = [
  'Created', 'Transaction number', 'Type', 'Amount (TZS)',
  'Status', 'Requester', 'Approved by', 'Reference', 'Actions',
] as const;

type RequestColumn = typeof ALL_COLUMNS[number];

export default function RequestsPage() {
  const { can, user } = useAuth();
  const [tab, setTab] = useState<'active' | 'all' | 'approved'>('active');
  const [search, setSearch] = useState('');
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(() => new Set(ALL_COLUMNS));
  const [selected, setSelected] = useState<TransactionView | null>(null);
  const [action, setAction] = useState<TransactionActionKind | null>(null);

  const requests = useTransactionRows(`requests:${tab}:${search}`, () => tab === 'active'
    ? listPendingApprovalTransactions()
    : tab === 'approved'
      ? listTransactions({ status: 'POSTED', take: 200 })
      : listTransactions({ status: 'PENDING_APPROVAL', take: 200 }));

  const filteredRows = useMemo(
    () => requests.rows.filter((row) => matchesTransactionSearch(row, search)),
    [requests.rows, search],
  );
  const { page, pageSize, visibleRows, pagination } = usePagedRows(filteredRows, 'Requests', 'requests');
  const emptyStateTitle = tab === 'approved' ? 'No approved requests found' : 'No pending requests found';

  function toggleColumn(column: string) {
    setVisibleColumns((previous) => {
      const next = new Set(previous);
      if (next.has(column)) next.delete(column); else next.add(column);
      return next;
    });
  }

  function completeAction() {
    setAction(null);
    setSelected(null);
    requests.reload();
  }

  function renderCell(column: RequestColumn, row: TransactionView): ReactNode {
    switch (column) {
      case 'Created': return formatDateTime(row.createdAt);
      case 'Transaction number': return row.number;
      case 'Type': return row.type;
      case 'Amount (TZS)': return formatMinorUnits(row.amountMinorUnits);
      case 'Status': return <span className="transaction-status">{transactionStatusLabel(row.status)}</span>;
      case 'Requester': return row.makerName || 'User unavailable';
      case 'Approved by': return row.checkerName || row.checkerUserId || '—';
      case 'Reference': return row.reference || '—';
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
        return <RowActionsMenu ariaLabel={`Request actions for ${row.number}`} items={items} />;
      }
      default: return '—';
    }
  }

  const visibleColumnCount = ALL_COLUMNS.filter((column) => visibleColumns.has(column)).length + 1;

  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>Requests</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label="Requests">
        <PageTabs
          idPrefix="request-views"
          ariaLabel="Request sections"
          options={[
            { value: 'active', label: 'Pending requests' },
            { value: 'all', label: 'All pending requests' },
            { value: 'approved', label: 'Approved requests' },
          ]}
          value={tab}
          onChange={(next) => { setTab(next as typeof tab); setShowColumnMenu(false); }}
        />

        <div id="request-views-panel" aria-labelledby={`request-views-tab-${tab}`} role="tabpanel">
          <div className="clients-filters accounts-list-filters accounts-compact-filters">
            <label className="clients-search accounts-search">
              <span className="accounts-filter-label">Search</span>
              <span className="clients-search-field"><Search size={16} aria-hidden="true" /><input type="search" name="search-requests" aria-label="Search requests" value={search} placeholder="Search requests" onChange={(event) => setSearch(event.target.value)} /></span>
            </label>
            <div className="accounts-filter-actions">
              <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={() => setSearch('')}>Clear filters</ActionButton>
              <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={requests.reload}>Refresh</ActionButton>
              <button type="button" className="button-secondary accounts-columns-toggle" onClick={() => setShowColumnMenu((value) => !value)} aria-label="Show or hide columns" title="Columns" aria-expanded={showColumnMenu} aria-controls="request-columns">
                <TableColumnsSplit size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
          <ColumnVisibilityMenu open={showColumnMenu} id="request-columns">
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
                {requests.loading ? (
                  <tr><td colSpan={visibleColumnCount}><LoadingState label="Loading requests…" /></td></tr>
                ) : requests.forbidden ? (
                  <tr><td colSpan={visibleColumnCount}><ForbiddenState message="You do not have access to transaction requests." /></td></tr>
                ) : requests.error ? (
                  <tr><td colSpan={visibleColumnCount}><ErrorState message={requests.error} onRetry={requests.reload} /></td></tr>
                ) : visibleRows.length === 0 ? (
                  <tr><td colSpan={visibleColumnCount}><EmptyState title={emptyStateTitle} /></td></tr>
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
