import { useCallback, useEffect, useRef, useState } from 'react';
import { Banknote, Download, Printer, Send, TableColumnsSplit, Search } from 'lucide-react';
import TransactionDialog from './TransactionDialog';
import { usePagedRows } from '../ui/Pagination';
import { RowActionsMenu } from '../ui/RowActionsMenu';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { PopupSelect } from '../ui/PopupSelect';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { ActionButton } from '../ui/ActionButton';
import { RecordViewer } from '../ui/record-viewer/RecordViewer';
import type { ViewerItem } from '../ui/record-viewer/types';
import { downloadCsv } from '../ui/download';
import { notify } from '../ui/notify';
import { formatEnum } from '../ui/enumLabels';
import { formatDate as formatSharedDate } from '../ui/format';
import { useAuth } from '../session/AuthProvider';
import { useRouter } from '../routing/router';
import '../settings/branches.css';
import '../accounts/loan-applications.css';

type LoanView = {
  id: string;
  accountNumber: string;
  memberName: string;
  productName: string;
  loanOfficerName: string;
  status: string;
  tenure: number;
  tenureUnit: string;
  loanAmount: number;
  balance: number;
  createdDate: string;
  overdueDays: number;
  provisioningStatus: string | null;
};

const DATA_COLUMNS = ['Account number', 'Member name', 'Product', 'Loan officer', 'Status', 'Tenure', 'Loan amount', 'Balance', 'Created date', 'Overdue days', 'Provisioning'] as const;
type DataColumn = (typeof DATA_COLUMNS)[number];
/** Actions is presentation-only and never exported or printed. */
const ALL_COLUMNS = [...DATA_COLUMNS, 'Actions'] as const;

const LOAN_AVATAR_PALETTE = [
  '#087bb5',
  '#0369a1',
  '#1d4ed8',
  '#2563eb',
  '#0284c7',
  '#4f46e5',
  '#334155',
  '#0e7490',
];

function loanAvatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return LOAN_AVATAR_PALETTE[hash % LOAN_AVATAR_PALETTE.length];
}

function loanInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'LN';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function loanStatusPillClass(status: string): string {
  const normalized = status.trim().toLowerCase();
  if (normalized === 'disbursed' || normalized === 'active' || normalized === 'approved') return 'is-active';
  if (normalized === 'new' || normalized === 'pending') return 'is-new';
  if (normalized === 'delinquent' || normalized === 'rejected' || normalized === 'written_off' || normalized === 'withdrawn') return 'is-delinquent';
  if (normalized === 'closed') return 'is-closed';
  return 'is-neutral';
}

function formatDate(value: string): string {
  return value ? formatSharedDate(value) : '—';
}

function formatMoney(value: number | null | undefined): string {
  return `TZS ${value?.toLocaleString() ?? '0'}`;
}

function loanCellValue(loan: LoanView, column: DataColumn): string {
  switch (column) {
    case 'Account number': return loan.accountNumber;
    case 'Member name': return loan.memberName;
    case 'Product': return loan.productName;
    case 'Loan officer': return loan.loanOfficerName;
    case 'Status': return formatEnum(loan.status);
    case 'Tenure': return `${loan.tenure} ${loan.tenureUnit}`;
    case 'Loan amount': return formatMoney(loan.loanAmount);
    case 'Balance': return formatMoney(loan.balance);
    case 'Created date': return formatDate(loan.createdDate);
    case 'Overdue days': return String(loan.overdueDays);
    case 'Provisioning': return formatEnum(loan.provisioningStatus);
    default: return '';
  }
}

export default function LoansPage() {
  const [loans, setLoans] = useState<LoanView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [tab, setTab] = useState<'active' | 'new' | 'closed'>('active');
  const [search, setSearch] = useState('');
  const [productFilter, setProductFilter] = useState('');
  const [officerFilter, setOfficerFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(() => new Set(ALL_COLUMNS));
  const [viewerItems, setViewerItems] = useState<ViewerItem[] | null>(null);
  const [selectedLoanId, setSelectedLoanId] = useState<string | null>(null);
  const [disbursingLoanId, setDisbursingLoanId] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const { can } = useAuth();
  const { navigate } = useRouter();
  const query = search.trim().toLocaleLowerCase();
  const products = [...new Set(loans.map((l) => l.productName))].sort();
  const officers = [...new Set(loans.map((l) => l.loanOfficerName))].sort();
  const statuses = [...new Set(loans.map((l) => l.status))].sort();
  const filteredLoans = loans.filter((l) => {
    const matchesSearch = [l.accountNumber, l.memberName, l.productName, l.loanOfficerName, l.status]
      .some((value) => value?.toLocaleLowerCase().includes(query));
    const normalizedStatus = l.status.trim().toLocaleUpperCase();
    if (tab === 'active' && (normalizedStatus === 'CLOSED' || normalizedStatus === 'NEW')) return false;
    if (tab === 'new' && normalizedStatus !== 'NEW') return false;
    if (tab === 'closed' && normalizedStatus !== 'CLOSED') return false;
    if (productFilter && l.productName !== productFilter) return false;
    if (officerFilter && l.loanOfficerName !== officerFilter) return false;
    if (statusFilter && l.status !== statusFilter) return false;
    return matchesSearch;
  });
  const { page, pageSize, visibleRows, pagination, setPage } = usePagedRows(filteredLoans, 'Loans', 'loans');

  const exportColumns = DATA_COLUMNS.filter((column) => visibleColumns.has(column));
  const canEdit = can('loans.edit');
  const canView = can('loans.view');

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const res = await fetch('/api/access/loan-accounts', { credentials: 'include', signal: controller.signal });
      if (!res.ok) {
        if (res.status === 403) setForbidden(true);
        else setError('Could not load loans.');
        return;
      }
      const data = await res.json();
      if (controller.signal.aborted) return;
      if (!Array.isArray(data)) throw new Error('The loan account response was not a list.');
      setLoans(data.map((item) => ({
        ...item,
        createdDate: item.createdDate ?? item.createdAt ?? '',
      })));
    } catch {
      if (controller.signal.aborted) return;
      setError('Could not load loans.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    return () => controllerRef.current?.abort();
  }, [load]);

  function toggleColumn(column: string) {
    setVisibleColumns((prev) => {
      const next = new Set(prev);
      if (next.has(column)) next.delete(column); else next.add(column);
      return next;
    });
  }

  function openLoan(loan: LoanView) {
    navigate(`/account/loan/${encodeURIComponent(loan.id)}`);
  }

  function editLoan(loan: LoanView) {
    navigate(`/account/loan/edit/${loan.id}`);
  }

  function exportLoans() {
    downloadCsv(
      'loans.csv',
      exportColumns,
      filteredLoans.map((loan) => exportColumns.map((column) => loanCellValue(loan, column))),
    );
    notify.success({ title: 'Report downloaded', message: 'Loans register exported as CSV.' });
  }

  function printLoans() {
    setViewerItems([{
      id: 'loans-register',
      type: 'report',
      title: 'Loans',
      subtitle: `${filteredLoans.length} loan${filteredLoans.length === 1 ? '' : 's'} · ${tab === 'active' ? 'Active' : tab === 'new' ? 'New' : 'Closed'}`,
      columns: ['No.', ...exportColumns],
      rows: filteredLoans.map((loan, index) => [String(index + 1), ...exportColumns.map((column) => loanCellValue(loan, column))]),
      requires: 'loans.view',
    }]);
  }

  const colVisible = (name: string) => visibleColumns.has(name);

  return (
    <>
      <div className="shell-heading loans-page-heading">
        <div>
          <h1 id="loans-title">
            <Banknote size={20} aria-hidden="true" className="loans-title-icon" />
            Loans
          </h1>
        </div>
        <div className="accounts-heading-actions">
          <ActionButton type="button" icon={<Download />} className="button-secondary accounts-outline-action" disabled={filteredLoans.length === 0} onClick={exportLoans}>Export</ActionButton>
          <ActionButton type="button" icon={<Printer />} className="button-secondary accounts-outline-action" disabled={filteredLoans.length === 0} onClick={printLoans}>Print</ActionButton>
        </div>
      </div>
      <section className="shell-panel" aria-label="Loans">
        <div className="loan-applications-toolbar">
          <div className="loan-applications-tabs" role="tablist" aria-label="Loan status">
            {(['active', 'new', 'closed'] as const).map((t) => {
              const label = t === 'active' ? 'Active' : t === 'new' ? 'New' : 'Closed';
              return (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={tab === t}
                  className={tab === t ? 'is-active' : ''}
                  onClick={() => { setTab(t); setSelectedLoanId(null); setPage(1); }}
                >
                  {label}
                </button>
              );
            })}
          </div>
          {tab === 'new' && can('transactions.create') && (
            <div className="loan-new-tab-actions">
              <ActionButton
                type="button"
                icon={<Send size={14} />}
                className="button-secondary accounts-outline-action"
                disabled={!selectedLoanId}
                onClick={() => { if (selectedLoanId) setDisbursingLoanId(selectedLoanId); }}
              >
                Disburse Loan
              </ActionButton>
            </div>
          )}
        </div>
        <div className="clients-filters accounts-list-filters accounts-compact-filters">
          <label className="clients-search accounts-search">
            <span className="accounts-filter-label">Search</span>
            <span className="clients-search-field">
              <Search size={16} aria-hidden="true" />
              <input type="search" name="search-loans" aria-label="Search loans" value={search} placeholder="Search" onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
            </span>
          </label>
          <PopupSelect
            ariaLabel="Product filter"
            label="Product"
            value={productFilter}
            options={[{ value: '', label: 'All products' }, ...products.map((value) => ({ value, label: value }))]}
            onChange={(value) => { setProductFilter(value); setPage(1); }}
            floatingMenu
          />
          <PopupSelect
            ariaLabel="Loan officer filter"
            label="Loan officer"
            value={officerFilter}
            options={[{ value: '', label: 'All officers' }, ...officers.map((value) => ({ value, label: value }))]}
            onChange={(value) => { setOfficerFilter(value); setPage(1); }}
            floatingMenu
          />
          <PopupSelect
            ariaLabel="Status filter"
            label="Status"
            value={statusFilter}
            options={[{ value: '', label: 'All statuses' }, ...statuses.map((value) => ({ value, label: formatEnum(value) }))]}
            onChange={(value) => { setStatusFilter(value); setPage(1); }}
            floatingMenu
          />
          <div className="accounts-filter-actions">
          <button type="button" className="button-secondary" onClick={() => { setSearch(''); setProductFilter(''); setOfficerFilter(''); setStatusFilter(''); setPage(1); }}>
            Clear filters
          </button>
          <button
            type="button"
            className="button-secondary accounts-columns-toggle"
            onClick={() => setShowColumnMenu((v) => !v)}
            aria-label="Show or hide columns"
            title="Columns"
            aria-expanded={showColumnMenu}
            aria-controls="loan-columns"
          >
            <TableColumnsSplit size={16} aria-hidden="true" />
          </button>
          </div>
        </div>
        <ColumnVisibilityMenu open={showColumnMenu} id="loan-columns">
          {ALL_COLUMNS.map((column) => (
            <label key={column} className="clients-column-option">
              <input type="checkbox" checked={visibleColumns.has(column)} onChange={() => toggleColumn(column)} />
              {column}
            </label>
          ))}
        </ColumnVisibilityMenu>

        {forbidden ? (
          <ForbiddenState message="Your role cannot view loans." />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : loading ? (
          <LoadingState label="Loading loans…" />
        ) : (
          <>
            <div className="loan-applications-table-wrap">
              <table className="loan-applications-table">
                <caption className="visually-hidden">Loans</caption>
                <thead>
                  <tr>
                    {tab === 'new' && <th scope="col" aria-label="Select loan" />}
                    <th scope="col" className="ui-serial-number">S/N</th>
                    {colVisible('Account number') && <th scope="col">Account number</th>}
                    {colVisible('Member name') && <th scope="col">Member name</th>}
                    {colVisible('Product') && <th scope="col">Product</th>}
                    {colVisible('Loan officer') && <th scope="col">Loan officer</th>}
                    {colVisible('Status') && <th scope="col">Status</th>}
                    {colVisible('Tenure') && <th scope="col">Tenure</th>}
                    {colVisible('Loan amount') && <th scope="col">Loan amount</th>}
                    {colVisible('Balance') && <th scope="col">Balance</th>}
                    {colVisible('Created date') && <th scope="col">Created date</th>}
                    {colVisible('Overdue days') && <th scope="col">Overdue days</th>}
                    {colVisible('Provisioning') && <th scope="col">Provisioning</th>}
                    {colVisible('Actions') && <th scope="col">Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((l, index) => {
                    return (
                      <tr
                        key={l.id}
                        className="client-row-clickable"
                        tabIndex={0}
                        aria-label={`Open loan account ${l.accountNumber}`}
                        onClick={() => openLoan(l)}
                        onKeyDown={(event) => {
                          const fromAction = event.target instanceof HTMLElement && Boolean(event.target.closest('button'));
                          if (!fromAction && (event.key === 'Enter' || event.key === ' ')) {
                            event.preventDefault();
                            openLoan(l);
                          }
                        }}
                      >
                        {tab === 'new' && (
                          <td onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
                            <input
                              type="checkbox"
                              aria-label={`Select loan ${l.accountNumber}`}
                              checked={selectedLoanId === l.id}
                              onChange={(event) => setSelectedLoanId(event.target.checked ? l.id : null)}
                            />
                          </td>
                        )}
                        <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                        {colVisible('Account number') && <td>{l.accountNumber}</td>}
                        {colVisible('Member name') && (
                          <td>
                            <span className="loan-person-cell">
                              <span className="loan-avatar-badge" style={{ background: loanAvatarColor(l.memberName) }} aria-hidden="true">{loanInitials(l.memberName)}</span>
                              <span>{l.memberName}</span>
                            </span>
                          </td>
                        )}
                        {colVisible('Product') && <td>{l.productName}</td>}
                        {colVisible('Loan officer') && (
                          <td>
                            {l.loanOfficerName?.trim() ? (
                              <span className="loan-person-cell">
                                <span className="loan-avatar-badge" style={{ background: loanAvatarColor(l.loanOfficerName) }} aria-hidden="true">{loanInitials(l.loanOfficerName)}</span>
                                <span>{l.loanOfficerName}</span>
                              </span>
                            ) : '—'}
                          </td>
                        )}
                        {colVisible('Status') && <td><span className={`loan-status-pill ${loanStatusPillClass(l.status)}`}>{formatEnum(l.status)}</span></td>}
                        {colVisible('Tenure') && <td>{l.tenure} {l.tenureUnit}</td>}
                        {colVisible('Loan amount') && <td className="loan-money-cell">{formatMoney(l.loanAmount)}</td>}
                        {colVisible('Balance') && <td className="loan-money-cell">{formatMoney(l.balance)}</td>}
                        {colVisible('Created date') && <td>{formatDate(l.createdDate)}</td>}
                        {colVisible('Overdue days') && <td>{l.overdueDays}</td>}
                        {colVisible('Provisioning') && <td>{formatEnum(l.provisioningStatus)}</td>}
                        {colVisible('Actions') && (
                          <td>
                            <RowActionsMenu
                              ariaLabel={`Actions for loan ${l.accountNumber}`}
                              orientation="vertical"
                              items={[
                                { ariaLabel: `View loan ${l.accountNumber}`, label: 'View details', onSelect: () => openLoan(l) },
                                ...(canEdit
                                  ? [{ ariaLabel: `Edit loan ${l.accountNumber}`, label: 'Edit', onSelect: () => editLoan(l) }]
                                  : []),
                              ]}
                            />
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {visibleRows.length === 0 && (
                <div style={{ textAlign: 'center', padding: 'var(--space-4)' }}>
                  <p className="clients-state" role="status" style={{ textAlign: 'center' }}>No loans match the filters.</p>
                </div>
              )}
            </div>
            {pagination}
          </>
        )}
      </section>
      {disbursingLoanId && (
        <TransactionDialog
          key={`disburse-${disbursingLoanId}`}
          type="Disburse Loan"
          initialAccountId={disbursingLoanId}
          onClose={() => setDisbursingLoanId(null)}
          onPosted={() => {
            setDisbursingLoanId(null);
            setSelectedLoanId(null);
            void load();
          }}
        />
      )}
      {viewerItems && canView && (
        <RecordViewer
          items={viewerItems}
          onClose={() => setViewerItems(null)}
        />
      )}
    </>
  );
}
