// biome-ignore-all lint/suspicious/noExplicitAny: product data from API is untyped
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Plus, RotateCcw, Search, TableColumnsSplit, Trash2, X } from 'lucide-react';
import { csrfHeaders } from '../api/csrf';
import { useRouter } from '../routing/router';
import { useAuth } from '../session/AuthProvider';
import { ActionButton } from '../ui/ActionButton';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { DataGrid, type Column } from '../ui/DataGrid';
import { Modal } from '../ui/Modal';
import { PageHeader } from '../ui/PageHeader';
import { usePagedRows } from '../ui/Pagination';
import { PageTabs } from '../ui/PageTabs';
import { PopupSelect } from '../ui/PopupSelect';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { useToast } from '../ui/Toast';
import { LoanProvisioningWorkspace } from '../ui/systemWorkspaces';
import { RowActionsMenu } from '../ui/RowActionsMenu';
import { SearchableSelect, type SearchableOption } from '../ui/SearchableSelect';
import { listCoaLedgers, listTaxRates } from './accounting-settings';
import './ProductSettings.css';

type Tab = 'loan' | 'savings' | 'interest' | 'fees' | 'provisioning';
type ProductRow = { id: string };
type ProductPermissions = {
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
};

type ProductRegister<T extends ProductRow> = {
  rows: T[];
  loading: boolean;
  error: string | null;
  forbidden: boolean;
  search: string;
  page: number;
  pageSize: number;
  visibleRows: T[];
  pagination: ReactNode;
  updateSearch: (value: string) => void;
  clearSearch: () => void;
  reload: () => Promise<void>;
  openDelete: (id: string, name: string) => void;
  dialog: ReactNode;
};

function displayValue(value: unknown): string {
  if (value === undefined || value === null || value === '') return 'N/A';
  if (typeof value === 'boolean') return value ? 'True' : 'False';
  return String(value);
}

function money(value: unknown): string {
  return typeof value === 'number'
    ? value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : 'N/A';
}

function dateValue(value: unknown): string {
  if (!value) return 'N/A';
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? 'N/A' : date.toLocaleDateString();
}

export default function ProductsPage() {
  const [tab, setTab] = useState<Tab>('loan');
  const { can } = useAuth();
  const { navigate } = useRouter();
  const permissions: ProductPermissions = {
    canCreate: can('settings.product.create'),
    canEdit: can('settings.product.edit'),
    canDelete: can('settings.product.delete'),
  };

  return (
    <>
      <PageHeader title="Product setup" trail={[{ label: 'Settings' }, { label: 'Products' }]} />
      <section className="shell-panel products-panel" aria-label="Product setup">
        <PageTabs idPrefix="product-settings" ariaLabel="Product setup sections" options={[
          { value: 'loan', label: 'Loan product' }, { value: 'savings', label: 'Savings product' }, { value: 'interest', label: 'Interest rate' }, { value: 'fees', label: 'Fee & penalties' }, { value: 'provisioning', label: 'Loan provisioning' },
        ]} value={tab} onChange={setTab} className="products-tabs" />

        <div id="product-settings-panel" aria-labelledby={`product-settings-tab-${tab}`} role="tabpanel">
          {tab === 'loan' && <LoanProductTab permissions={permissions} onCreate={() => navigate('/settings/products/loan/new')} />}
          {tab === 'savings' && <SavingsProductTab permissions={permissions} onCreate={() => navigate('/settings/products/savings/new')} />}
          {tab === 'interest' && <InterestRateTab permissions={permissions} />}
          {tab === 'fees' && <FeePenaltiesTab permissions={permissions} />}
          {tab === 'provisioning' && <LoanProvisioningWorkspace />}
        </div>
      </section>
    </>
  );
}

function useProductList<T extends ProductRow>(endpoint: string, label: string) {
  const [rows, setRows] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [search, setSearch] = useState('');
  const controllerRef = useRef<AbortController | null>(null);

  const filtered = useMemo(
    () => rows.filter((row) => JSON.stringify(row).toLowerCase().includes(search.trim().toLowerCase())),
    [rows, search],
  );
  const { page, pageSize, visibleRows, pagination, setPage } = usePagedRows(filtered, label);

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const response = await fetch(endpoint, { credentials: 'include', signal: controller.signal });
      if (!response.ok) {
        if (response.status === 403) setForbidden(true);
        else setError(`Could not load ${label.toLowerCase()}.`);
        return;
      }
      const data: T[] = await response.json();
      if (controller.signal.aborted) return;
      setRows(data);
    } catch {
      if (!controller.signal.aborted) setError(`Could not load ${label.toLowerCase()}.`);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [endpoint, label]);

  useEffect(() => {
    void load();
    return () => controllerRef.current?.abort();
  }, [load]);

  return {
    rows,
    loading,
    error,
    forbidden,
    search,
    page,
    pageSize,
    visibleRows,
    pagination,
    updateSearch: (value: string) => { setSearch(value); setPage(1); },
    clearSearch: () => { setSearch(''); setPage(1); },
    reload: load,
  };
}

function useProductRegister<T extends ProductRow>(endpoint: string, label: string, deleteLabel: string): ProductRegister<T> {
  const list = useProductList<T>(endpoint, label);
  const deletion = useProductDelete(endpoint, deleteLabel, list.reload);
  return { ...list, openDelete: deletion.open, dialog: deletion.dialog };
}

function ProductListPanel<T extends ProductRow>({
  register,
  columns,
  searchLabel,
  emptyHint,
  permissions,
  createLabel,
  onCreate,
  columnMenuId,
}: {
  register: ProductRegister<T>;
  columns: Column<T>[];
  searchLabel: string;
  emptyHint: string;
  permissions: ProductPermissions;
  createLabel?: string;
  onCreate?: () => void;
  columnMenuId: string;
}) {
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(
    () => new Set(columns.map((column) => column.key)),
  );
  const hasFilters = Boolean(register.search.trim());
  const displayedColumns = columns.filter((column) => visibleColumns.has(column.key));

  if (register.forbidden) {
    return <ForbiddenState message="Your role cannot view products." />;
  }

  return (
    <>
      <div className="products-toolbar">
        <ProductSearch value={register.search} onChange={register.updateSearch} label={searchLabel} />
        <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={register.clearSearch} disabled={!hasFilters}>Clear filters</ActionButton>
        {columns.length > 1 && (
          <button
            type="button"
            className="button-secondary accounts-columns-toggle"
            onClick={() => setShowColumnMenu((current) => !current)}
            aria-label="Show or hide columns"
            title="Columns"
            aria-expanded={showColumnMenu}
            aria-controls={columnMenuId}
          >
            <TableColumnsSplit size={16} aria-hidden="true" />
          </button>
        )}
        {permissions.canCreate && createLabel && onCreate && (
          <ActionButton type="button" icon={<Plus />} className="button-primary" onClick={onCreate}>{createLabel}</ActionButton>
        )}
      </div>
      <ColumnVisibilityMenu open={showColumnMenu} id={columnMenuId}>
        {columns.map((column) => (
          <label key={column.key} className="clients-column-option">
            <input
              type="checkbox"
              checked={visibleColumns.has(column.key)}
              onChange={() => setVisibleColumns((current) => {
                const next = new Set(current);
                if (next.has(column.key)) next.delete(column.key);
                else next.add(column.key);
                return next;
              })}
            />
            {column.header}
          </label>
        ))}
      </ColumnVisibilityMenu>
      {register.error ? (
        <ErrorState message={register.error} onRetry={() => void register.reload()} />
      ) : register.loading ? (
        <LoadingState label={`Loading ${searchLabel}…`} />
      ) : (
        <DataGrid
          caption={searchLabel}
          columns={displayedColumns}
          rows={register.visibleRows}
          serialOffset={(register.page - 1) * register.pageSize}
          rowKey={(row) => row.id}
          empty={(
            <EmptyState
              title={hasFilters ? `No matching ${searchLabel}.` : `No ${searchLabel}.`}
              description={hasFilters ? 'Change the search term to see other products.' : emptyHint}
            />
          )}
          footer={register.pagination}
        />
      )}
      {register.dialog}
    </>
  );
}

function LoanProductTab({ permissions, onCreate }: { permissions: ProductPermissions; onCreate: () => void }) {
  const register = useProductRegister<any>('/api/settings/loan-products', 'Loan products', 'loan product');
  const { navigate } = useRouter();
  const columns: Column<any>[] = [
    { key: 'name', header: 'Name', render: (product) => displayValue(product.name) },
    { key: 'interestRate', header: 'Interest rate', render: (product) => product.interestRate == null || !product.interestRateType ? 'N/A' : `${product.interestRate}% ${product.interestRateType}` },
    { key: 'minimumLoanAmount', header: 'Loan amount', render: (product) => `${money(product.minimumLoanAmount)} to ${money(product.maximumLoanAmount)}` },
    { key: 'tenureMin', header: 'Tenure', render: (product) => product.tenureMin == null || product.tenureMax == null || !product.tenureUnit ? 'N/A' : `${product.tenureUnit} ${product.tenureMin} to ${product.tenureMax}` },
    { key: 'status', header: 'Status', render: (product) => displayValue(product.status) },
  ];
  if (permissions.canEdit || permissions.canDelete) {
    columns.push({
      key: 'actions',
      header: 'Actions',
      render: (product) => (
        <span className="resource-row-actions">
          <RowActionsMenu
            ariaLabel={`Actions for loan product ${product.name}`}
            items={[
              ...(permissions.canEdit ? [{
                ariaLabel: `Edit loan product ${product.name}`,
                label: 'Edit',
                onSelect: () => navigate(`/settings/products/loan/${product.id}/edit`),
              }] : []),
              ...(permissions.canDelete ? [{
                ariaLabel: `Delete loan product ${product.name}`,
                label: 'Delete',
                onSelect: () => register.openDelete(product.id, product.name),
              }] : []),
            ]}
          />
        </span>
      ),
    });
  }

  return (
    <ProductListPanel
      register={register}
      columns={columns}
      searchLabel="loan products"
      emptyHint="No loan products are configured."
      permissions={permissions}
      createLabel="New loan product"
      onCreate={onCreate}
      columnMenuId="loan-product-columns"
    />
  );
}

function SavingsProductTab({ permissions, onCreate }: { permissions: ProductPermissions; onCreate: () => void }) {
  const register = useProductRegister<any>('/api/settings/savings-products', 'Savings products', 'savings product');
  const { navigate } = useRouter();
  const columns: Column<any>[] = [
    { key: 'name', header: 'Name', render: (product) => displayValue(product.name) },
    { key: 'type', header: 'Type', render: (product) => displayValue(product.type) },
    { key: 'accountNumber', header: 'Account number', render: (product) => displayValue(product.accountNumber) },
    { key: 'generalLedgerCode', header: 'General ledger code', render: (product) => displayValue(product.generalLedgerCode) },
    { key: 'description', header: 'Description', render: (product) => displayValue(product.description) },
  ];
  if (permissions.canEdit || permissions.canDelete) {
    columns.push({
      key: 'actions',
      header: 'Actions',
      render: (product) => (
        <span className="resource-row-actions">
          <RowActionsMenu
            ariaLabel={`Actions for savings product ${product.name}`}
            items={[
              ...(permissions.canEdit ? [{
                ariaLabel: `Edit savings product ${product.name}`,
                label: 'Edit',
                onSelect: () => navigate(`/settings/products/savings/${product.id}/edit`),
              }] : []),
              ...(permissions.canDelete ? [{
                ariaLabel: `Delete savings product ${product.name}`,
                label: 'Delete',
                onSelect: () => register.openDelete(product.id, product.name),
              }] : []),
            ]}
          />
        </span>
      ),
    });
  }

  return (
    <ProductListPanel
      register={register}
      columns={columns}
      searchLabel="savings products"
      emptyHint="No savings products are configured."
      permissions={permissions}
      createLabel="New savings product"
      onCreate={onCreate}
      columnMenuId="savings-product-columns"
    />
  );
}

function InterestRateTab({ permissions }: { permissions: ProductPermissions }) {
  const register = useProductRegister<any>('/api/settings/interest-rates', 'Interest rates', 'interest rate');
  const columns: Column<any>[] = [
    { key: 'name', header: 'Name', render: (rate) => displayValue(rate.name) },
    { key: 'startDate', header: 'Start date', render: (rate) => dateValue(rate.startDate) },
    { key: 'endDate', header: 'End date', render: (rate) => dateValue(rate.endDate) },
    { key: 'interestRateType', header: 'Type', render: (rate) => displayValue(rate.interestRateType) },
  ];
  if (permissions.canDelete) {
    columns.push({
      key: 'actions',
      header: 'Actions',
      render: (rate) => (
        <span className="resource-row-actions">
          <RowActionsMenu
            ariaLabel={`Actions for interest rate ${rate.name}`}
            items={[{
              ariaLabel: `Delete interest rate ${rate.name}`,
              label: 'Delete',
              onSelect: () => register.openDelete(rate.id, rate.name),
            }]}
          />
        </span>
      ),
    });
  }

  return (
    <ProductListPanel
      register={register}
      columns={columns}
      searchLabel="interest rates"
      emptyHint="No interest rates are configured."
      permissions={permissions}
      columnMenuId="interest-rate-columns"
    />
  );
}

function FeePenaltiesTab({ permissions }: { permissions: ProductPermissions }) {
  const { show } = useToast();
  const register = useProductRegister<any>('/api/settings/charges', 'Charges', 'fee or penalty');
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [chargeName, setChargeName] = useState('');
  const [chargeType, setChargeType] = useState('');
  const [generalLedger, setGeneralLedger] = useState('');
  const [taxRates, setTaxRates] = useState('');
  const [ledgerOptions, setLedgerOptions] = useState<SearchableOption[]>([]);
  const [taxRateOptions, setTaxRateOptions] = useState<SearchableOption[]>([]);
  const [ledgersLoading, setLedgersLoading] = useState(true);
  const [taxRatesLoading, setTaxRatesLoading] = useState(true);
  const [ledgersUnavailable, setLedgersUnavailable] = useState(false);
  const [taxRatesUnavailable, setTaxRatesUnavailable] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLedgersLoading(true);
    setTaxRatesLoading(true);
    setLedgersUnavailable(false);
    setTaxRatesUnavailable(false);

    // The charge payload stores strings, so use the authoritative codes as values.
    void listCoaLedgers('', controller.signal)
      .then((ledgers) => {
        if (controller.signal.aborted) return;
        setLedgerOptions(ledgers
          .filter((ledger, index, all) => ledger.code.trim() !== '' && all.findIndex((candidate) => candidate.code === ledger.code) === index)
          .map((ledger) => ({ value: ledger.code, label: `${ledger.code} · ${ledger.name}` })));
      })
      .catch(() => {
        if (!controller.signal.aborted) setLedgersUnavailable(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLedgersLoading(false);
      });

    void listTaxRates(controller.signal)
      .then((rates) => {
        if (controller.signal.aborted) return;
        setTaxRateOptions(rates
          .filter((rate, index, all) => rate.code.trim() !== '' && all.findIndex((candidate) => candidate.code === rate.code) === index)
          .map((rate) => ({ value: rate.code, label: `${rate.code} · ${rate.name}` })));
      })
      .catch(() => {
        if (!controller.signal.aborted) setTaxRatesUnavailable(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setTaxRatesLoading(false);
      });

    return () => controller.abort();
  }, []);

  const columns: Column<any>[] = [
    { key: 'accountNumber', header: 'Account number', render: (charge) => displayValue(charge.accountNumber) },
    { key: 'chargeName', header: 'Charge name', render: (charge) => displayValue(charge.chargeName) },
    { key: 'chargeFeeType', header: 'Charge type', render: (charge) => displayValue(charge.chargeFeeType ?? charge.chargeType ?? charge.type) },
    { key: 'generalLedgerCode', header: 'General ledger code', render: (charge) => displayValue(charge.generalLedgerCode) },
    { key: 'taxRates', header: 'Tax rates', render: (charge) => displayValue(charge.taxRates) },
    { key: 'taxInclusive', header: 'Tax inclusive', render: (charge) => displayValue(charge.taxInclusive) },
  ];
  if (permissions.canDelete) {
    columns.push({
      key: 'actions',
      header: 'Actions',
      render: (charge) => (
        <span className="resource-row-actions">
          <RowActionsMenu
            ariaLabel={`Actions for charge ${charge.chargeName}`}
            items={[{
              ariaLabel: `Delete charge ${charge.chargeName}`,
              label: 'Delete',
              onSelect: () => register.openDelete(charge.id, charge.chargeName),
            }]}
          />
        </span>
      ),
    });
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!chargeType) { show('Select a charge type.', 'error'); return; }
    if (ledgersLoading) { show('General ledger codes are loading.', 'error'); return; }
    if (ledgersUnavailable || ledgerOptions.length === 0) { show('General ledger codes are unavailable.', 'error'); return; }
    if (!generalLedger) { show('Select a general ledger code.', 'error'); return; }
    setSaving(true);
    try {
      const body = { chargeName, chargeFeeType: chargeType, generalLedgerCode: generalLedger, taxRates, taxInclusive: false };
      const response = await fetch('/api/settings/charges', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...(await csrfHeaders()) },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error?.error || 'Failed to create charge.');
      }
      show('Charge created.', 'success');
      setShowForm(false);
      setChargeName(''); setChargeType(''); setGeneralLedger(''); setTaxRates('');
      void register.reload();
    } catch (error) {
      show(error instanceof Error ? error.message : 'Failed to create charge.', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <ProductListPanel
        register={register}
        columns={columns}
        searchLabel="charges"
        emptyHint="No charges are configured."
        permissions={permissions}
        createLabel="Add charge"
        onCreate={() => setShowForm(true)}
        columnMenuId="charge-columns"
      />
      <Modal
        title="Add charge"
        open={showForm}
        onClose={() => { if (!saving) setShowForm(false); }}
        className="product-wizard product-charge-editor"
        footer={<>
          <ActionButton type="button" icon={<X />} className="button-secondary" disabled={saving} onClick={() => setShowForm(false)}>Cancel</ActionButton>
          <ActionButton key={saving ? 'saving' : 'create'} type="submit" form="charge-form" icon={<Plus />} className="button-primary" disabled={saving}>{saving ? 'Saving…' : 'Create charge'}</ActionButton>
        </>}
      >
        <form id="charge-form" className="product-form" onSubmit={(event) => void handleSubmit(event)}>
          <fieldset>
            <legend>Charge details</legend>
            <label><span className="required-label-text">Charge Name <span className="required-marker" aria-hidden="true">*</span></span><input value={chargeName} onChange={(event) => setChargeName(event.target.value)} required /></label>
            <div className="product-form-field"><PopupSelect ariaLabel="Charge Type" label="Charge Type *" value={chargeType} options={[{ value: '', label: 'Select an option' }, { value: 'Percentage', label: 'Percentage' }, { value: 'Fixed', label: 'Fixed' }]} onChange={setChargeType} floatingMenu /></div>
            <div className="product-form-field">
              <label htmlFor="charge-general-ledger"><span className="required-label-text">General ledger code <span className="required-marker" aria-hidden="true">*</span></span></label>
              <SearchableSelect
                id="charge-general-ledger"
                name="generalLedgerCode"
                aria-label="General ledger code"
                options={ledgerOptions}
                value={generalLedger}
                onChange={setGeneralLedger}
                fallbackLabel={generalLedger}
                filterOnly={!ledgersLoading && (ledgersUnavailable || ledgerOptions.length === 0)}
                emptyMessage={ledgersLoading ? 'Loading…' : ledgersUnavailable ? 'Unavailable' : 'No options'}
                placeholder={ledgersLoading ? 'Loading…' : 'Select or type to search'}
              />
            </div>
            <div className="product-form-field">
              <label htmlFor="charge-tax-rates">Tax rates</label>
              <SearchableSelect
                id="charge-tax-rates"
                name="taxRates"
                aria-label="Tax rates"
                options={taxRateOptions}
                value={taxRates}
                onChange={setTaxRates}
                fallbackLabel={taxRates}
                filterOnly={!taxRatesLoading && (taxRatesUnavailable || taxRateOptions.length === 0)}
                emptyMessage={taxRatesLoading ? 'Loading…' : taxRatesUnavailable ? 'Unavailable' : 'No options'}
                placeholder={taxRatesLoading ? 'Loading…' : 'Select or type to search'}
              />
            </div>
          </fieldset>
        </form>
      </Modal>
    </>
  );
}

function useProductDelete(endpoint: string, label: string, onDeleted: () => Promise<void> | void) {
  const { show } = useToast();
  const [pending, setPending] = useState<{ id: string; name: string } | null>(null);
  const [saving, setSaving] = useState(false);

  async function confirm() {
    if (!pending) return;
    setSaving(true);
    try {
      const response = await fetch(`${endpoint}/${encodeURIComponent(pending.id)}`, {
        method: 'DELETE',
        credentials: 'include',
        headers: { ...(await csrfHeaders()) },
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body?.error || `Could not delete ${label}.`);
      }
      show(`Deleted ${pending.name}.`, 'success');
      setPending(null);
      await onDeleted();
    } catch (error) {
      show(error instanceof Error ? error.message : `Could not delete ${label}.`, 'error');
    } finally {
      setSaving(false);
    }
  }

  return {
    open: (id: string, name: string) => setPending({ id, name }),
    dialog: (
      <Modal
        title={`Delete ${label}`}
        open={pending !== null}
        onClose={() => { if (!saving) setPending(null); }}
        footer={<>
          <ActionButton type="button" icon={<X />} className="button-secondary" disabled={saving} onClick={() => setPending(null)}>Cancel</ActionButton>
          <ActionButton type="button" icon={<Trash2 />} className="button-primary" disabled={saving} onClick={() => void confirm()}>{saving ? 'Deleting…' : 'Delete'}</ActionButton>
        </>}
      >
        <p>Delete {pending?.name}? Existing references may prevent deletion.</p>
      </Modal>
    ),
  };
}

function ProductSearch({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  return (
    <label className="product-search">
      <span className="visually-hidden">Search {label}</span>
      <span className="product-search-control"><Search size={16} aria-hidden="true" /><input id={`search-${label.replace(/\s+/g, '-')}`} name={`search-${label.replace(/\s+/g, '-')}`} type="search" value={value} placeholder={`Search ${label}`} onChange={(event) => onChange(event.target.value)} /></span>
    </label>
  );
}
