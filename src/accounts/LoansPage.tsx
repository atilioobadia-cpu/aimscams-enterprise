import { useCallback, useEffect, useRef, useState } from 'react';
import { usePagedRows } from '../ui/Pagination';
import { RowActionsMenu } from '../ui/RowActionsMenu';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { TableColumnsSplit, Search, X } from 'lucide-react';
import { PopupSelect } from '../ui/PopupSelect';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { ActionButton } from '../ui/ActionButton';
import { Modal } from '../ui/Modal';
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

const ALL_COLUMNS = ['Account number', 'Member name', 'Product', 'Loan officer', 'Status', 'Tenure', 'Loan amount', 'Balance', 'Created date', 'Overdue days', 'Provisioning', 'Actions'] as const;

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
  const [viewing, setViewing] = useState<LoanView | null>(null);
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(new Set(ALL_COLUMNS));
  const controllerRef = useRef<AbortController | null>(null);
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

  const colVisible = (name: string) => visibleColumns.has(name);

  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>Loans</h1>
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
                  onClick={() => { setTab(t); setPage(1); }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
        <div className="clients-filters accounts-list-filters accounts-compact-filters">
          <label className="clients-search accounts-search">
            <span className="accounts-filter-label">Search</span>
            <span className="clients-search-field">
              <Search size={16} aria-hidden="true" />
              <input type="search" name="search-loans" aria-label="Search loans" value={search} placeholder="Search loans" onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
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
            options={[{ value: '', label: 'All statuses' }, ...statuses.map((value) => ({ value, label: value }))]}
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
                        onClick={() => setViewing(l)}
                        onKeyDown={(event) => {
                          const fromAction = event.target instanceof HTMLElement && Boolean(event.target.closest('button'));
                          if (!fromAction && (event.key === 'Enter' || event.key === ' ')) {
                            event.preventDefault();
                            setViewing(l);
                          }
                        }}
                      >
                        <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                        {colVisible('Account number') && <td>{l.accountNumber}</td>}
                        {colVisible('Member name') && <td>{l.memberName}</td>}
                        {colVisible('Product') && <td>{l.productName}</td>}
                        {colVisible('Loan officer') && <td>{l.loanOfficerName}</td>}
                        {colVisible('Status') && <td>{l.status}</td>}
                        {colVisible('Tenure') && <td>{l.tenure} {l.tenureUnit}</td>}
                        {colVisible('Loan amount') && <td>{`TZS ${l.loanAmount?.toLocaleString() ?? '0'}`}</td>}
                        {colVisible('Balance') && <td>{`TZS ${l.balance?.toLocaleString() ?? '0'}`}</td>}
                        {colVisible('Created date') && <td>{l.createdDate && !Number.isNaN(new Date(l.createdDate).getTime()) ? new Date(l.createdDate).toLocaleDateString() : '—'}</td>}
                        {colVisible('Overdue days') && <td>{l.overdueDays}</td>}
                        {colVisible('Provisioning') && <td>{l.provisioningStatus || 'N/A'}</td>}
                        {colVisible('Actions') && (
                          <td>
                            <RowActionsMenu
                              ariaLabel={`Actions for loan ${l.accountNumber}`}
                              orientation="vertical"
                              items={[{ ariaLabel: `View loan ${l.accountNumber}`, label: 'View', onSelect: () => setViewing(l) }]}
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
      <Modal
        title={viewing ? `Loan account ${viewing.accountNumber}` : 'Loan account'}
        open={viewing !== null}
        onClose={() => setViewing(null)}
        footer={<ActionButton type="button" icon={<X />} className="button-secondary" onClick={() => setViewing(null)}>Close</ActionButton>}
      >
        {viewing && (
          <dl className="loan-account-detail-grid">
            <div><dt>Member name</dt><dd>{viewing.memberName || '—'}</dd></div>
            <div><dt>Product</dt><dd>{viewing.productName || '—'}</dd></div>
            <div><dt>Loan officer</dt><dd>{viewing.loanOfficerName || '—'}</dd></div>
            <div><dt>Status</dt><dd>{viewing.status || '—'}</dd></div>
            <div><dt>Loan amount</dt><dd>TZS {viewing.loanAmount?.toLocaleString() ?? '0'}</dd></div>
            <div><dt>Balance</dt><dd>TZS {viewing.balance?.toLocaleString() ?? '0'}</dd></div>
            <div><dt>Tenure</dt><dd>{viewing.tenure} {viewing.tenureUnit}</dd></div>
            <div><dt>Created date</dt><dd>{viewing.createdDate && !Number.isNaN(new Date(viewing.createdDate).getTime()) ? new Date(viewing.createdDate).toLocaleDateString() : '—'}</dd></div>
            <div><dt>Overdue days</dt><dd>{viewing.overdueDays}</dd></div>
            <div><dt>Provisioning</dt><dd>{viewing.provisioningStatus || '—'}</dd></div>
          </dl>
        )}
      </Modal>
    </>
  );
}
