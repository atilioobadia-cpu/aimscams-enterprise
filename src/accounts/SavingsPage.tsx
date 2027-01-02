import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronDown, Inbox, Plus, Save, Search, Trash2, Wallet, X } from 'lucide-react';
import { csrfHeaders } from '../api/csrf';
import { apiGet, isApiError } from '../api/client';
import { DialogShell } from '../ui/DialogShell';
import { formatDate as formatSharedDate, formatDateTime } from '../ui/format';
import { ActionButton } from '../ui/ActionButton';
import { PopupSelect } from '../ui/PopupSelect';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { usePagedRows } from '../ui/Pagination';
import { DetailSections } from '../ui/DetailSections';
import { RowActionsMenu } from '../ui/RowActionsMenu';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { notify } from '../ui/notify';
import { TableColumnsSplit } from 'lucide-react';
import '../settings/branches.css';
import '../accounts/loan-applications.css';

type SavingsAccountView = {
  id: string;
  accountNumber: string;
  accountName: string | null;
  clientId: string;
  productId: string;
  memberNo: string;
  memberName: string;
  productName: string;
  type: string;
  status: string;
  createdAt: string;
};

type SavingsDraft = {
  accountNumber: string;
  accountName: string;
  clientId: string;
  productId: string;
  type: string;
  status: string;
};

type ClientOption = { id: string; fullName: string; referenceNo: string; status: string };
type SavingsProductOption = { id: string; name: string; type: string };

const emptyDraft: SavingsDraft = {
  accountNumber: '',
  accountName: '',
  clientId: '',
  productId: '',
  type: 'Savings',
  status: 'Active',
};

const ALL_COLUMNS = ['Account number', 'Member ID', 'Member name', 'Product', 'Type', 'Creation date', 'Status', 'Actions'] as const;

const SAVINGS_AVATAR_PALETTE = [
  '#087bb5',
  '#0369a1',
  '#1d4ed8',
  '#2563eb',
  '#0284c7',
  '#4f46e5',
  '#334155',
  '#0e7490',
];

function savingsAvatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return SAVINGS_AVATAR_PALETTE[hash % SAVINGS_AVATAR_PALETTE.length];
}

function savingsInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function savingsStatusPillClass(status: string): string {
  const normalized = status.trim().toLowerCase();
  if (normalized === 'active' || normalized === 'approved') return 'is-active';
  if (normalized === 'pending' || normalized === 'new') return 'is-pending';
  if (normalized === 'inactive' || normalized === 'closed') return 'is-closed';
  return 'is-neutral';
}

function formatDate(value: string, includeTime = false) {
  if (!value) return '—';
  const formatted = includeTime ? formatDateTime(value) : formatSharedDate(value);
  return formatted === 'N/A' ? '—' : formatted;
}

export default function SavingsPage() {
  const show = (text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    if (tone === 'success') notify.success({ title: 'Success', message: text });
    else if (tone === 'error') notify.error({ title: 'Error', message: text });
    else notify.info({ title: 'Info', message: text });
  };
  const [accounts, setAccounts] = useState<SavingsAccountView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<SavingsDraft>(emptyDraft);
  const [viewing, setViewing] = useState<SavingsAccountView | null>(null);
  const [pendingDelete, setPendingDelete] = useState<SavingsAccountView | null>(null);
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [clientOptions, setClientOptions] = useState<ClientOption[]>([]);
  const [productOptions, setProductOptions] = useState<SavingsProductOption[]>([]);
  const [optionsLoading, setOptionsLoading] = useState(false);
  const [optionsError, setOptionsError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [productFilter, setProductFilter] = useState('');
  const [showExtraFilters, setShowExtraFilters] = useState(false);
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(new Set(ALL_COLUMNS));
  const controllerRef = useRef<AbortController | null>(null);
  const optionsControllerRef = useRef<AbortController | null>(null);
  const query = search.trim().toLocaleLowerCase();
  const types = [...new Set(accounts.map((a) => a.type))].sort();
  const statuses = [...new Set(accounts.map((a) => a.status))].sort();
  const products = [...new Set(accounts.map((a) => a.productName))].sort();
  const filteredAccounts = accounts.filter((a) => {
    const matchesSearch = [a.accountNumber, a.memberNo, a.memberName, a.accountName, a.type, a.status]
      .some((value) => value?.toLocaleLowerCase().includes(query));
    if (typeFilter && a.type !== typeFilter) return false;
    if (statusFilter && a.status !== statusFilter) return false;
    if (productFilter && a.productName !== productFilter) return false;
    return matchesSearch;
  });
  const { page, pageSize, visibleRows, pagination, setPage } = usePagedRows(filteredAccounts, 'Savings accounts');

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const data = await apiGet<unknown>('/api/access/savings-accounts', controller.signal);
      if (!Array.isArray(data)) throw new Error('Savings accounts could not be read.');
      const [clientsResult, productsResult] = await Promise.allSettled([
        apiGet<unknown>('/api/clients', controller.signal),
        apiGet<unknown>('/api/settings/savings-products', controller.signal),
      ]);
      if (controller.signal.aborted) return;
      const clients = clientsResult.status === 'fulfilled' && Array.isArray(clientsResult.value) ? clientsResult.value : [];
      const products = productsResult.status === 'fulfilled' && Array.isArray(productsResult.value) ? productsResult.value : [];
      const clientNames = new Map(clients.flatMap((client): [string, string][] =>
        typeof client?.id === 'string' && typeof client?.fullName === 'string' ? [[client.id, client.fullName]] : []));
      const clientNumbers = new Map(clients.flatMap((client): [string, string][] =>
        typeof client?.id === 'string' && typeof client?.memberNo === 'string' ? [[client.id, client.memberNo]] : []));
      const productNames = new Map(products.flatMap((product): [string, string][] =>
        typeof product?.id === 'string' && typeof product?.name === 'string' ? [[product.id, product.name]] : []));
      setAccounts(data.filter((item): item is Record<string, unknown> => typeof item === 'object' && item !== null).map((item) => ({
        ...item,
        memberNo: clientNumbers.get(typeof item.clientId === 'string' ? item.clientId : '') ?? '',
        memberName: clientNames.get(typeof item.clientId === 'string' ? item.clientId : '') ?? (typeof item.memberName === 'string' ? item.memberName : ''),
        productName: productNames.get(typeof item.productId === 'string' ? item.productId : '') ?? (typeof item.productName === 'string' ? item.productName : ''),
      })) as SavingsAccountView[]);
    } catch (cause) {
      if (controller.signal.aborted) return;
      if (isApiError(cause) && cause.status === 403) setForbidden(true);
      else setError(cause instanceof Error ? cause.message : 'Could not load savings accounts.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  const loadFormOptions = useCallback(async () => {
    optionsControllerRef.current?.abort();
    const controller = new AbortController();
    optionsControllerRef.current = controller;
    setOptionsLoading(true);
    setOptionsError(null);
    try {
      const [clients, products] = await Promise.all([
        apiGet<unknown>('/api/clients', controller.signal),
        apiGet<unknown>('/api/settings/savings-products', controller.signal),
      ]);
      if (!Array.isArray(clients) || !Array.isArray(products)) {
        throw new Error('Client and product options could not be read.');
      }
      setClientOptions(clients.filter((item): item is ClientOption =>
        typeof item?.id === 'string' && typeof item?.fullName === 'string' &&
        typeof item?.referenceNo === 'string' && typeof item?.status === 'string'));
      setProductOptions(products.filter((item): item is SavingsProductOption =>
        typeof item?.id === 'string' && typeof item?.name === 'string' && typeof item?.type === 'string'));
    } catch (cause) {
      if (controller.signal.aborted) return;
      setOptionsError(isApiError(cause) && cause.status === 403
        ? 'Your role cannot load the client or savings product choices.'
        : cause instanceof Error ? cause.message : 'Could not load client and product choices.');
    } finally {
      if (!controller.signal.aborted) setOptionsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    return () => {
      controllerRef.current?.abort();
      optionsControllerRef.current?.abort();
    };
  }, [load]);

  function openCreate() {
    setDraft(emptyDraft);
    setEditingId(null);
    setActionError(null);
    setFormOpen(true);
    void loadFormOptions();
  }

  function openEdit(account: SavingsAccountView) {
    setDraft({
      accountNumber: account.accountNumber,
      accountName: account.accountName ?? '',
      clientId: account.clientId,
      productId: account.productId,
      type: account.type,
      status: account.status,
    });
    setEditingId(account.id);
    setActionError(null);
    setFormOpen(true);
    void loadFormOptions();
  }

  function closeForm() {
    optionsControllerRef.current?.abort();
    setFormOpen(false);
    setEditingId(null);
    setActionError(null);
  }

  async function save() {
    if (!draft.clientId.trim() || !draft.productId.trim()) {
      setActionError(!draft.clientId.trim() ? 'Select a client.' : 'Select a savings product.');
      return;
    }
    setSaving(true);
    setActionError(null);
    try {
      const res = await fetch(
        editingId ? `/api/access/savings-accounts/${editingId}` : '/api/access/savings-accounts',
        {
          method: editingId ? 'PUT' : 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', ...(await csrfHeaders()) },
          body: JSON.stringify({
            accountName: draft.accountName.trim() || null,
            clientId: draft.clientId.trim(),
            productId: draft.productId.trim(),
            type: draft.type,
            status: draft.status,
          }),
        },
      );
      if (!res.ok) {
        const detail = await res.json().catch(() => ({}));
        throw new Error(detail?.error || 'Could not save the savings account.');
      }
      show(editingId ? 'Savings account updated.' : 'Savings account created.', 'success');
      closeForm();
      void load();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'Could not save the savings account.');
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setSaving(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/access/savings-accounts/${pendingDelete.id}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: { ...(await csrfHeaders()) },
      });
      if (!res.ok) {
        const detail = await res.json().catch(() => ({}));
        throw new Error(detail?.error || 'Could not delete the savings account.');
      }
      show('Savings account deleted.', 'success');
      setPendingDelete(null);
      void load();
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'Could not delete the savings account.');
      setPendingDelete(null);
    } finally {
      setSaving(false);
    }
  }

  function toggleColumn(column: string) {
    setVisibleColumns((prev) => {
      const next = new Set(prev);
      if (next.has(column)) next.delete(column); else next.add(column);
      return next;
    });
  }

  const colVisible = (name: string) => visibleColumns.has(name);
  const clientSelectOptions = [
    { value: '', label: 'Select a client' },
    ...clientOptions.map((client) => ({ value: client.id, label: `${client.fullName} · ${client.referenceNo}` })),
    ...(editingId && draft.clientId && !clientOptions.some((client) => client.id === draft.clientId)
      ? [{ value: draft.clientId, label: `Current client · ${draft.clientId}` }]
      : []),
  ];
  const productSelectOptions = [
    { value: '', label: 'Select a savings product' },
    ...productOptions.map((product) => ({ value: product.id, label: `${product.name} · ${product.type}` })),
    ...(editingId && draft.productId && !productOptions.some((product) => product.id === draft.productId)
      ? [{ value: draft.productId, label: `Current product · ${draft.productId}` }]
      : []),
  ];

  return (
    <>
      <div className="shell-heading loans-page-heading">
        <div>
          <h1>
            <Wallet size={20} aria-hidden="true" className="loans-title-icon" />
            Savings
          </h1>
        </div>
        <ActionButton type="button" icon={<Plus />} className="button-secondary accounts-outline-action" onClick={openCreate}>New saving</ActionButton>
      </div>
      <section className="shell-panel" aria-label="Savings accounts">
        <div className="clients-filters accounts-list-filters accounts-compact-filters">
          <label className="clients-search accounts-search">
            <span className="accounts-filter-label">Search</span>
            <span className="clients-search-field">
              <Search size={16} aria-hidden="true" />
              <input type="search" name="search-savings-accounts" aria-label="Search savings accounts" value={search} placeholder="Search" onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
            </span>
          </label>
          <PopupSelect
            ariaLabel="Savings product filter"
            label="Product"
            value={productFilter}
            options={[{ value: '', label: 'All products' }, ...products.map((value) => ({ value, label: value }))]}
            onChange={(value) => { setProductFilter(value); setPage(1); }}
            floatingMenu
          />
          <PopupSelect
            ariaLabel="Account status filter"
            label="Status"
            value={statusFilter}
            options={[{ value: '', label: 'All statuses' }, ...statuses.map((value) => ({ value, label: value }))]}
            onChange={(value) => { setStatusFilter(value); setPage(1); }}
            floatingMenu
          />
          <div className="accounts-filter-actions">
            <button
              type="button"
              className={`savings-add-filters-btn${showExtraFilters || typeFilter ? ' is-active' : ''}`}
              aria-expanded={showExtraFilters}
              onClick={() => setShowExtraFilters((current) => !current)}
            >
              <Plus size={14} aria-hidden="true" />
              <span>Add Filters{typeFilter ? ' (1)' : ''}</span>
              <ChevronDown size={14} aria-hidden="true" />
            </button>
            <button type="button" className="button-secondary" onClick={() => { setSearch(''); setTypeFilter(''); setStatusFilter(''); setProductFilter(''); setPage(1); }}>
              Clear filters
            </button>
            <button
              type="button"
              className="button-secondary accounts-columns-toggle"
              onClick={() => setShowColumnMenu((v) => !v)}
              aria-label="Show or hide columns"
              title="Columns"
              aria-expanded={showColumnMenu}
              aria-controls="savings-columns"
            >
              <TableColumnsSplit size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
        {showExtraFilters && (
          <section className="savings-extra-filters" aria-label="Additional savings filters">
            <PopupSelect
              ariaLabel="Account type filter"
              label="Type"
              value={typeFilter}
              options={[{ value: '', label: 'All types' }, ...types.map((value) => ({ value, label: value }))]}
              onChange={(value) => { setTypeFilter(value); setPage(1); }}
              floatingMenu
            />
          </section>
        )}
        <ColumnVisibilityMenu open={showColumnMenu} id="savings-columns">
          {ALL_COLUMNS.map((column) => (
            <label key={column} className="clients-column-option">
              <input type="checkbox" checked={visibleColumns.has(column)} onChange={() => toggleColumn(column)} />
              {column}
            </label>
          ))}
        </ColumnVisibilityMenu>
        {forbidden ? (
          <ForbiddenState message="Your role cannot view savings accounts." />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : loading ? (
          <LoadingState label="Loading savings accounts…" />
        ) : (
          <>
            <div className="loan-applications-table-wrap">
              <table className="loan-applications-table">
                <caption className="visually-hidden">Savings accounts</caption>
                <thead>
                  <tr>
                    <th scope="col" className="ui-serial-number">S/N</th>
                    {colVisible('Account number') && <th scope="col">Account number</th>}
                    {colVisible('Member ID') && <th scope="col">Member ID</th>}
                    {colVisible('Member name') && <th scope="col">Member name</th>}
                    {colVisible('Product') && <th scope="col">Product</th>}
                    {colVisible('Type') && <th scope="col">Type</th>}
                    {colVisible('Creation date') && <th scope="col">Creation date</th>}
                    {colVisible('Status') && <th scope="col">Status</th>}
                    {colVisible('Actions') && <th scope="col">Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.length === 0 ? (
                    <tr>
                      <td colSpan={1 + ALL_COLUMNS.filter((column) => colVisible(column)).length}>
                        <div className="client-empty-state" role="status">
                          <Inbox size={28} aria-hidden="true" />
                          <span>No data available</span>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    visibleRows.map((a, index) => (
                      <tr
                        key={a.id}
                        className="client-row-clickable"
                        tabIndex={0}
                        aria-label={`Open savings account ${a.accountNumber}`}
                        onClick={() => setViewing(a)}
                        onKeyDown={(event) => {
                          const fromAction = event.target instanceof HTMLElement && Boolean(event.target.closest('button'));
                          if (!fromAction && (event.key === 'Enter' || event.key === ' ')) {
                            event.preventDefault();
                            setViewing(a);
                          }
                        }}
                      >
                        <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                        {colVisible('Account number') && <td>{a.accountNumber}</td>}
                        {colVisible('Member ID') && <td>{a.memberNo || 'N/A'}</td>}
                        {colVisible('Member name') && (
                          <td>
                            <span className="loan-person-cell">
                              <span className="loan-avatar-badge" style={{ background: savingsAvatarColor(a.memberName) }} aria-hidden="true">{savingsInitials(a.memberName)}</span>
                              <span>{a.memberName}</span>
                            </span>
                          </td>
                        )}
                        {colVisible('Product') && <td>{a.productName}</td>}
                        {colVisible('Type') && <td>{a.type}</td>}
                        {colVisible('Creation date') && <td>{formatDate(a.createdAt)}</td>}
                        {colVisible('Status') && <td><span className={`loan-status-pill ${savingsStatusPillClass(a.status)}`}>{a.status}</span></td>}
                        {colVisible('Actions') && <td>
                          <RowActionsMenu
                            ariaLabel={`Actions for savings account ${a.accountNumber}`}
                            items={[
                              {
                                ariaLabel: `View savings account ${a.accountNumber}`,
                                label: 'View',
                                onSelect: () => setViewing(a),
                              },
                              {
                                ariaLabel: `Edit savings account ${a.accountNumber}`,
                                label: 'Edit',
                                onSelect: () => openEdit(a),
                              },
                              {
                                ariaLabel: `Delete savings account ${a.accountNumber}`,
                                label: 'Delete',
                                onSelect: () => setPendingDelete(a),
                                danger: true,
                              },
                            ]}
                          />
                        </td>}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            {pagination}
          </>
        )}
      </section>

      <DialogShell
        title={editingId ? 'Edit savings account' : 'New savings account'}
        open={formOpen}
        movable
        onClose={closeForm}
        footer={
          <>
            <ActionButton type="button" icon={<X />} className="button-secondary" onClick={closeForm}>Cancel</ActionButton>
            <ActionButton type="button" icon={<Save />} className="button-primary" onClick={() => void save()} disabled={saving || optionsLoading || optionsError !== null}>
              {saving ? 'Saving…' : 'Save account'}
            </ActionButton>
          </>
        }
      >
        <form className="resource-form savings-account-form" onSubmit={(event) => { event.preventDefault(); void save(); }}>
          <label className="resource-field">
            <span>Account number</span>
            <input className="input" aria-label="Account number" value={draft.accountNumber} placeholder={editingId ? undefined : 'Pending'} disabled />
          </label>
          <label className="resource-field">
            <span>Account name</span>
            <input className="input" value={draft.accountName} onChange={(event) => setDraft({ ...draft, accountName: event.target.value })} />
          </label>
          <div className="resource-field">
            <span>Client / member <span className="required-marker" aria-hidden="true">*</span></span>
            <PopupSelect
              ariaLabel="Client or member"
              value={draft.clientId}
              options={clientSelectOptions}
              onChange={(value) => setDraft({ ...draft, clientId: value })}
              disabled={optionsLoading || optionsError !== null || editingId !== null}
              floatingMenu
            />
          </div>
          <div className="resource-field">
            <span>Savings product <span className="required-marker" aria-hidden="true">*</span></span>
            <PopupSelect
              ariaLabel="Savings product"
              value={draft.productId}
              options={productSelectOptions}
              onChange={(value) => setDraft({ ...draft, productId: value })}
              disabled={optionsLoading || optionsError !== null || editingId !== null}
              floatingMenu
            />
          </div>
          <div className="resource-field">
            <span>Type</span>
            <PopupSelect
              ariaLabel="Account type"
              value={draft.type}
              options={[
                { value: 'Savings', label: 'Savings' },
                { value: 'Current', label: 'Current' },
                { value: 'Deposit', label: 'Deposit' },
              ]}
              onChange={(value) => setDraft({ ...draft, type: value })}
            />
          </div>
          <div className="resource-field">
            <span>Status</span>
            <PopupSelect
              ariaLabel="Account status"
              value={draft.status}
              options={[{ value: 'Active', label: 'Active' }, { value: 'Inactive', label: 'Inactive' }]}
              onChange={(value) => setDraft({ ...draft, status: value })}
            />
          </div>
        </form>
        {optionsLoading && <LoadingState label="Loading clients and savings products…" />}
        {optionsError && <ErrorState message={optionsError} onRetry={() => void loadFormOptions()} />}
        {actionError && <div className="step-validation-backdrop savings-validation-backdrop" role="presentation"><div className="step-validation-dialog" role="alertdialog" aria-modal="true" aria-label="Required field"><span className="step-validation-icon" aria-hidden="true">!</span><strong>Required field</strong><p>{actionError}</p><button type="button" className="button-primary" onClick={() => setActionError(null)}>Close</button></div></div>}
      </DialogShell>

      <DialogShell
        title="Savings account details"
        open={viewing !== null}
        movable
        onClose={() => setViewing(null)}
        footer={<ActionButton type="button" icon={<X />} className="button-secondary" onClick={() => setViewing(null)}>Close</ActionButton>}
      >
        <DetailSections sections={[{
          title: 'Savings account',
          fields: [
            { label: 'Account number', value: viewing?.accountNumber ?? 'N/A' },
            { label: 'Member ID', value: viewing?.memberNo || 'N/A' },
            { label: 'Account name', value: viewing?.accountName || 'N/A' },
            { label: 'Member name', value: viewing?.memberName || 'N/A' },
            { label: 'Savings product', value: viewing?.productName || 'N/A' },
            { label: 'Type', value: viewing?.type ?? 'N/A' },
            { label: 'Status', value: viewing?.status ?? 'N/A' },
            { label: 'Created', value: viewing ? formatDate(viewing.createdAt, true) : 'N/A' },
          ],
        }]} />
      </DialogShell>

      <DialogShell
        title="Delete savings account"
        open={pendingDelete !== null}
        movable
        onClose={() => setPendingDelete(null)}
        footer={
          <>
            <ActionButton type="button" icon={<X />} className="button-secondary" onClick={() => setPendingDelete(null)}>Cancel</ActionButton>
            <ActionButton type="button" icon={<Trash2 />} className="button-primary" onClick={() => void confirmDelete()} disabled={saving}>Delete account</ActionButton>
          </>
        }
      >
        <p>Delete savings account {pendingDelete?.accountNumber}? This action cannot be undone.</p>
        {actionError && <p className="form-error" role="alert">{actionError}</p>}
      </DialogShell>
    </>
  );
}
