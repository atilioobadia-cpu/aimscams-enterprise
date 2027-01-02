import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { clickableRowProps } from '../ui/rowClick';
import { Inbox, Mail, RefreshCw, RotateCcw, Search, TableColumnsSplit } from 'lucide-react';
import { listPendingApprovalTransactions, listTransactions, type TransactionView } from '../api/transactions';
import { useAuth } from '../session/AuthProvider';
import { ActionButton } from '../ui/ActionButton';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { PageTabs } from '../ui/PageTabs';
import { usePagedRows } from '../ui/Pagination';
import { RowActionsMenu, type RowAction } from '../ui/RowActionsMenu';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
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

function statusPillClass(status: string): string {
  const normalized = status.trim().toUpperCase();
  if (normalized === 'POSTED') return 'is-active';
  if (normalized === 'PENDING_APPROVAL' || normalized === 'DRAFT') return 'is-pending';
  if (normalized === 'REJECTED') return 'is-rejected';
  if (normalized === 'REVERSED') return 'is-closed';
  return 'is-neutral';
}

export default function RequestsPage() {
  const { can, user } = useAuth();
  const [tab, setTab] = useState<'active' | 'all' | 'approved'>('active');
  const [search, setSearch] = useState('');
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(() => new Set(ALL_COLUMNS));
  const [selected, setSelected] = useState<TransactionView | null>(null);
  const [action, setAction] = useState<TransactionActionKind | null>(null);
  const [kpiRows, setKpiRows] = useState<readonly TransactionView[]>([]);
  const [kpiReloadToken, setKpiReloadToken] = useState(0);

  useEffect(() => {
    void kpiReloadToken;
    let active = true;
    listTransactions({ take: 200 })
      .then((rows) => { if (active) setKpiRows(Array.isArray(rows) ? rows : []); })
      .catch(() => { if (active) setKpiRows([]); });
    return () => { active = false; };
  }, [kpiReloadToken]);

  const kpis = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    let reversed = 0;
    for (const row of kpiRows) {
      if (row.status === 'PENDING_APPROVAL' || row.status === 'DRAFT') pending += 1;
      else if (row.status === 'POSTED') approved += 1;
      else if (row.status === 'REJECTED') rejected += 1;
      else if (row.status === 'REVERSED') reversed += 1;
    }
    return {
      total: kpiRows.length,
      pending,
      approved,
      rejected,
      reversed,
    };
  }, [kpiRows]);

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
  const emptyStateTitle = tab === 'approved' ? 'No approved requests found' : 'No data available';

  function toggleColumn(column: string) {
    setVisibleColumns((previous) => {
      const next = new Set(previous);
      if (next.has(column)) next.delete(column); else next.add(column);
      return next;
    });
  }

  function reloadAll() {
    requests.reload();
    setKpiReloadToken((token) => token + 1);
  }

  function completeAction() {
    setAction(null);
    setSelected(null);
    reloadAll();
  }

  function renderPerson(name: string | null | undefined) {
    const display = name?.trim();
    if (!display) return '—';
    return (
      <span className="loan-person-cell">
        <span className="loan-avatar-badge" style={{ background: avatarColor(display) }} aria-hidden="true">
          {initialsFor(display)}
        </span>
        <span>{display}</span>
      </span>
    );
  }

  function renderCell(column: RequestColumn, row: TransactionView): ReactNode {
    switch (column) {
      case 'Created': return formatDateTime(row.createdAt);
      case 'Transaction number': return row.number;
      case 'Type': return row.type;
      case 'Amount (TZS)': return formatMinorUnits(row.amountMinorUnits);
      case 'Status': return <span className={`loan-status-pill ${statusPillClass(row.status)}`}>{transactionStatusLabel(row.status)}</span>;
      case 'Requester': return renderPerson(row.makerName || row.makerUserId || 'User unavailable');
      case 'Approved by': return renderPerson(row.checkerName || row.checkerUserId);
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
      <div className="shell-heading loans-page-heading requests-kpi-header">
        <div className="requests-title-block">
          <h1>
            <Mail className="loans-title-icon" size={22} aria-hidden="true" />
            Requests
          </h1>
        </div>
        <section className="requests-kpi-strip" aria-label="Request summary">
          <div className="requests-kpi-item">
            <span className="requests-kpi-label">Total Requests</span>
            <strong className="requests-kpi-value">{kpis.total}</strong>
          </div>
          <div className="requests-kpi-item">
            <span className="requests-kpi-label">Pending Requests</span>
            <strong className="requests-kpi-value">{kpis.pending}</strong>
          </div>
          <div className="requests-kpi-item">
            <span className="requests-kpi-label">Approved Requests</span>
            <strong className="requests-kpi-value">{kpis.approved}</strong>
          </div>
          <div className="requests-kpi-item">
            <span className="requests-kpi-label">Rejected Requests</span>
            <strong className="requests-kpi-value">{kpis.rejected}</strong>
          </div>
          <div className="requests-kpi-item">
            <span className="requests-kpi-label">Reversed Requests</span>
            <strong className="requests-kpi-value">{kpis.reversed}</strong>
          </div>
        </section>
      </div>

      <section className="shell-panel" aria-label="Requests">
        <div className="loan-applications-toolbar">
          <PageTabs
            idPrefix="request-views"
            className="loan-applications-tabs"
            ariaLabel="Request sections"
            options={[
              { value: 'active', label: 'Pending Requests' },
              { value: 'all', label: 'All Pending Requests' },
              { value: 'approved', label: 'Approved Requests' },
            ]}
            value={tab}
            onChange={(next) => { setTab(next as typeof tab); setShowColumnMenu(false); }}
          />
        </div>

        <div id="request-views-panel" aria-labelledby={`request-views-tab-${tab}`} role="tabpanel">
          <div className="clients-filters accounts-list-filters requests-list-filters accounts-compact-filters">
            <label className="clients-search accounts-search">
              <span className="accounts-filter-label">Search</span>
              <span className="clients-search-field">
                <Search size={16} aria-hidden="true" />
                <input
                  type="search"
                  name="search-requests"
                  aria-label="Search requests"
                  value={search}
                  placeholder="Search requests"
                  onChange={(event) => setSearch(event.target.value)}
                />
              </span>
            </label>
            <div className="accounts-filter-actions">
              <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={() => setSearch('')}>
                Clear filters
              </ActionButton>
              <ActionButton type="button" icon={<RefreshCw />} className="button-secondary" onClick={reloadAll}>
                Refresh
              </ActionButton>
              <button
                type="button"
                className="button-secondary accounts-columns-toggle"
                onClick={() => setShowColumnMenu((value) => !value)}
                aria-label="Show or hide columns"
                title="Columns"
                aria-expanded={showColumnMenu}
                aria-controls="request-columns"
              >
                <TableColumnsSplit size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
          <ColumnVisibilityMenu open={showColumnMenu} id="request-columns">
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
                {requests.loading ? (
                  <tr><td colSpan={visibleColumnCount}><LoadingState label="Loading requests…" /></td></tr>
                ) : requests.forbidden ? (
                  <tr><td colSpan={visibleColumnCount}><ForbiddenState message="You do not have access to transaction requests." /></td></tr>
                ) : requests.error ? (
                  <tr><td colSpan={visibleColumnCount}><ErrorState message={requests.error} onRetry={reloadAll} /></td></tr>
                ) : visibleRows.length === 0 ? (
                  <tr>
                    <td colSpan={visibleColumnCount}>
                      <div className="client-empty-state" role="status">
                        <Inbox size={28} aria-hidden="true" />
                        <span>{emptyStateTitle}</span>
                      </div>
                    </td>
                  </tr>
                ) : visibleRows.map((row, index) => (
                  <tr key={row.id} {...clickableRowProps(() => setSelected(row))}>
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
