import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  FolderOpen,
  Inbox,
  Plus,
  RotateCcw,
  Save,
  Search,
  TableColumnsSplit,
  X,
} from 'lucide-react';
import { apiGet, isApiError } from '../api/client';
import { getPostingOptions, type PostingOption } from '../api/transactions';
import { ActionButton } from '../ui/ActionButton';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { DialogShell } from '../ui/DialogShell';
import { formatDate } from '../ui/format';
import { usePagedRows } from '../ui/Pagination';
import { PageTabs } from '../ui/PageTabs';
import { PopupSelect } from '../ui/PopupSelect';
import { RecordDetailModal } from '../ui/RecordDetailModal';
import { clickableRowProps } from '../ui/rowClick';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import '../accounts/loan-applications.css';
import './asset-forms.css';

type FixedAssetRecord = {
  id: string;
  name: string;
  assetNumber: string;
  assetType: string;
  status: string;
  entryDate: string;
  supplierName: string | null;
  supplierCompany: string | null;
  supplierAddress: string | null;
  serialNumber?: string | null;
};

type AssetTypeSummary = {
  id: string;
  name: string;
  count: number;
  ledger: string;
};

const assetTypeColumns = ['Name', 'Linked Assets', 'Ledger'] as const;
const assetAllocationColumns = [
  'External Asset ID',
  'Name',
  'Asset Type',
  'Asset Status',
  'Serial Number',
  'Supplier Name',
  'Supplier Company',
  'Supplier Address',
  'Entry Date',
] as const;

function statusPillClass(status: string): string {
  const normalized = status.trim().toUpperCase();
  if (normalized === 'PURCHASED' || normalized === 'ACTIVE') return 'is-active';
  if (normalized === 'FIXED_GRANT') return 'is-pending';
  return 'is-neutral';
}

function statusLabel(value: string): string {
  if (value === 'FIXED_GRANT') return 'Fixed grant asset';
  if (value === 'PURCHASED') return 'Purchased asset';
  return value || '—';
}

export default function AssetTypesPage() {
  const [tab, setTab] = useState<'type' | 'allocation'>('type');
  const [search, setSearch] = useState('');
  const [allocationName, setAllocationName] = useState('');
  const [allocationType, setAllocationType] = useState('');
  const [showExtraFilters, setShowExtraFilters] = useState(false);
  const [showAssetTypeDialog, setShowAssetTypeDialog] = useState(false);
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [viewingType, setViewingType] = useState<AssetTypeSummary | null>(null);
  const [viewingAllocation, setViewingAllocation] = useState<FixedAssetRecord | null>(null);
  const [visibleTypeColumns, setVisibleTypeColumns] = useState<Set<string>>(() => new Set(assetTypeColumns));
  const [visibleAllocationColumns, setVisibleAllocationColumns] = useState<Set<string>>(() => new Set(assetAllocationColumns));

  const [assets, setAssets] = useState<FixedAssetRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);

  const [ledgers, setLedgers] = useState<PostingOption[]>([]);
  const [ledgersLoading, setLedgersLoading] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [draftResidual, setDraftResidual] = useState('0');
  const [draftRate, setDraftRate] = useState('0');
  const [draftLedgerId, setDraftLedgerId] = useState('');
  const [draftDepLedgerId, setDraftDepLedgerId] = useState('');

  const controllerRef = useRef<AbortController | null>(null);

  const loadAssets = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const rows = await apiGet<FixedAssetRecord[]>('/api/accounting/fixed-assets', controller.signal);
      if (controller.signal.aborted) return;
      setAssets(Array.isArray(rows) ? rows : []);
    } catch (cause) {
      if (controller.signal.aborted) return;
      if (isApiError(cause) && cause.status === 403) setForbidden(true);
      else setError(isApiError(cause) ? cause.message : 'Could not load asset records.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAssets();
    return () => controllerRef.current?.abort();
  }, [loadAssets]);

  function openAddDialog() {
    setShowAssetTypeDialog(true);
    if (ledgers.length > 0) return;
    setLedgersLoading(true);
    getPostingOptions()
      .then((options) => setLedgers(Array.isArray(options?.ledgers) ? options.ledgers : []))
      .catch(() => setLedgers([]))
      .finally(() => setLedgersLoading(false));
  }

  function closeAddDialog() {
    setShowAssetTypeDialog(false);
    setDraftName('');
    setDraftResidual('0');
    setDraftRate('0');
    setDraftLedgerId('');
    setDraftDepLedgerId('');
  }

  const assetTypeSummaries = useMemo<AssetTypeSummary[]>(() => {
    const counts = new Map<string, number>();
    for (const asset of assets) {
      const label = asset.assetType?.trim();
      if (!label) continue;
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, count]) => ({ id: name, name, count, ledger: 'Configured via Fixed Asset' }));
  }, [assets]);

  const filteredTypes = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    if (!term) return assetTypeSummaries;
    return assetTypeSummaries.filter((item) => item.name.toLocaleLowerCase().includes(term));
  }, [assetTypeSummaries, search]);

  const assetTypeFilterOptions = useMemo(() => [
    { value: '', label: 'All asset types' },
    ...assetTypeSummaries.map((item) => ({ value: item.name, label: item.name })),
  ], [assetTypeSummaries]);

  const filteredAllocations = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    const nameTerm = allocationName.trim().toLocaleLowerCase();
    return assets.filter((asset) => {
      if (allocationType && asset.assetType !== allocationType) return false;
      if (nameTerm && !asset.name.toLocaleLowerCase().includes(nameTerm)) return false;
      if (!term) return true;
      return [
        asset.assetNumber,
        asset.name,
        asset.assetType,
        asset.status,
        asset.supplierName ?? '',
        asset.supplierCompany ?? '',
      ].some((value) => value.toLocaleLowerCase().includes(term));
    });
  }, [assets, search, allocationName, allocationType]);

  const typePaging = usePagedRows(filteredTypes, 'Asset types', 'asset types');
  const allocationPaging = usePagedRows(filteredAllocations, 'Asset allocations', 'allocations');

  const ledgerSelectOptions = useMemo(() => [
    { value: '', label: ledgersLoading ? 'Loading ledgers…' : ledgers.length === 0 ? 'No ledgers available' : 'Select ledger' },
    ...ledgers.map((ledger) => ({ value: ledger.id, label: `[${ledger.code}] ${ledger.name}` })),
  ], [ledgers, ledgersLoading]);

  function toggleTypeColumn(column: string) {
    setVisibleTypeColumns((prev) => {
      const next = new Set(prev);
      if (next.has(column)) next.delete(column); else next.add(column);
      return next;
    });
  }

  function toggleAllocationColumn(column: string) {
    setVisibleAllocationColumns((prev) => {
      const next = new Set(prev);
      if (next.has(column)) next.delete(column); else next.add(column);
      return next;
    });
  }

  const typeColVisible = (name: string) => visibleTypeColumns.has(name);
  const allocColVisible = (name: string) => visibleAllocationColumns.has(name);
  const typeColSpan = assetTypeColumns.filter(typeColVisible).length + 1;
  const allocColSpan = assetAllocationColumns.filter(allocColVisible).length + 1;

  return (
    <>
      <div className="shell-heading loans-page-heading">
        <div>
          <h1>
            <FolderOpen className="loans-title-icon" size={22} aria-hidden="true" />
            Assets
          </h1>
        </div>
        <div className="accounts-heading-actions panel-actions">
          <ActionButton type="button" icon={<Plus />} className="accounts-outline-action" onClick={openAddDialog}>
            Add Asset Type
          </ActionButton>
        </div>
      </div>

      <section className="shell-panel" aria-label="Asset types">
        <div className="loan-applications-toolbar">
          <PageTabs
            idPrefix="asset-management"
            className="loan-applications-tabs"
            ariaLabel="Asset management sections"
            options={[
              { value: 'type', label: 'Asset Type' },
              { value: 'allocation', label: 'Asset Allocation' },
            ]}
            value={tab}
            onChange={(next) => { setTab(next); setShowColumnMenu(false); }}
          />
        </div>

        <div id="asset-management-panel" aria-labelledby={`asset-management-tab-${tab}`} role="tabpanel">
          {tab === 'type' && (
            <>
              <div className="clients-filters accounts-list-filters asset-filter-bar accounts-compact-filters">
                <label className="clients-search accounts-search">
                  <span className="accounts-filter-label">Search</span>
                  <span className="clients-search-field">
                    <Search size={16} aria-hidden="true" />
                    <input
                      type="search"
                      aria-label="Search asset types"
                      value={search}
                      placeholder="Search asset types"
                      onChange={(event) => setSearch(event.target.value)}
                    />
                  </span>
                </label>
                <div className="accounts-filter-actions">
                  <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={() => setSearch('')}>
                    Clear filters
                  </ActionButton>
                  <button
                    type="button"
                    className="button-secondary accounts-columns-toggle"
                    onClick={() => setShowColumnMenu((v) => !v)}
                    aria-label="Show or hide columns"
                    title="Columns"
                    aria-expanded={showColumnMenu}
                    aria-controls="asset-type-columns"
                  >
                    <TableColumnsSplit size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>
              <ColumnVisibilityMenu open={showColumnMenu} id="asset-type-columns">
                {assetTypeColumns.map((column) => (
                  <label key={column} className="clients-column-option">
                    <input type="checkbox" checked={visibleTypeColumns.has(column)} onChange={() => toggleTypeColumn(column)} />
                    {column}
                  </label>
                ))}
              </ColumnVisibilityMenu>
              <div className="loan-applications-table-wrap">
                <table className="loan-applications-table">
                  <thead>
                    <tr>
                      <th scope="col" className="ui-serial-number">S/N</th>
                      {assetTypeColumns.map((col) => (
                        typeColVisible(col) && <th key={col} scope="col">{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr><td colSpan={typeColSpan}><LoadingState label="Loading asset types…" /></td></tr>
                    ) : forbidden ? (
                      <tr><td colSpan={typeColSpan}><ForbiddenState message="You do not have access to asset records." /></td></tr>
                    ) : error ? (
                      <tr><td colSpan={typeColSpan}><ErrorState message={error} onRetry={() => { void loadAssets(); }} /></td></tr>
                    ) : typePaging.visibleRows.length === 0 ? (
                      <tr>
                        <td colSpan={typeColSpan}>
                          <div className="client-empty-state" role="status">
                            <Inbox size={28} aria-hidden="true" />
                            <span>No data available</span>
                          </div>
                        </td>
                      </tr>
                    ) : typePaging.visibleRows.map((row, index) => (
                      <tr key={row.id} {...clickableRowProps(() => setViewingType(row))}>
                        <td className="ui-serial-number">{(typePaging.page - 1) * typePaging.pageSize + index + 1}</td>
                        {typeColVisible('Name') && <td>{row.name}</td>}
                        {typeColVisible('Linked Assets') && <td>{row.count}</td>}
                        {typeColVisible('Ledger') && <td>{row.ledger}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {typePaging.pagination}
              </div>
            </>
          )}

          {tab === 'allocation' && (
            <>
              <div className="clients-filters accounts-list-filters asset-filter-bar accounts-compact-filters">
                <label className="clients-search accounts-search">
                  <span className="accounts-filter-label">Search</span>
                  <span className="clients-search-field">
                    <Search size={16} aria-hidden="true" />
                    <input
                      type="search"
                      aria-label="Search asset allocations"
                      value={search}
                      placeholder="Search allocations"
                      onChange={(event) => setSearch(event.target.value)}
                    />
                  </span>
                </label>
                <label className="clients-search accounts-search">
                  <span className="accounts-filter-label">Name</span>
                  <span className="clients-search-field">
                    <Search size={16} aria-hidden="true" />
                    <input
                      type="search"
                      aria-label="Filter by asset name"
                      value={allocationName}
                      placeholder="Name"
                      onChange={(event) => setAllocationName(event.target.value)}
                    />
                  </span>
                </label>
                <div className="accounts-filter-actions">
                  <button
                    type="button"
                    className={`savings-add-filters-btn${showExtraFilters || allocationType ? ' is-active' : ''}`}
                    aria-expanded={showExtraFilters}
                    onClick={() => setShowExtraFilters((current) => !current)}
                  >
                    <span>+ Add Filters</span>
                    <ChevronDown size={14} aria-hidden="true" />
                  </button>
                  <ActionButton
                    type="button"
                    icon={<RotateCcw />}
                    className="button-secondary"
                    onClick={() => { setSearch(''); setAllocationName(''); setAllocationType(''); }}
                  >
                    Clear filters
                  </ActionButton>
                  <button
                    type="button"
                    className="button-secondary accounts-columns-toggle"
                    onClick={() => setShowColumnMenu((v) => !v)}
                    aria-label="Show or hide columns"
                    title="Columns"
                    aria-expanded={showColumnMenu}
                    aria-controls="asset-allocation-columns"
                  >
                    <TableColumnsSplit size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>
              {showExtraFilters && (
                <div className="savings-extra-filters">
                  <PopupSelect
                    ariaLabel="Asset type filter"
                    label="Asset Type"
                    value={allocationType}
                    options={assetTypeFilterOptions}
                    onChange={setAllocationType}
                    floatingMenu
                  />
                </div>
              )}
              <ColumnVisibilityMenu open={showColumnMenu} id="asset-allocation-columns">
                {assetAllocationColumns.map((column) => (
                  <label key={column} className="clients-column-option">
                    <input type="checkbox" checked={visibleAllocationColumns.has(column)} onChange={() => toggleAllocationColumn(column)} />
                    {column}
                  </label>
                ))}
              </ColumnVisibilityMenu>
              <div className="loan-applications-table-wrap">
                <table className="loan-applications-table">
                  <thead>
                    <tr>
                      <th scope="col" className="ui-serial-number">S/N</th>
                      {assetAllocationColumns.map((col) => (
                        allocColVisible(col) && <th key={col} scope="col">{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr><td colSpan={allocColSpan}><LoadingState label="Loading asset allocations…" /></td></tr>
                    ) : forbidden ? (
                      <tr><td colSpan={allocColSpan}><ForbiddenState message="You do not have access to asset records." /></td></tr>
                    ) : error ? (
                      <tr><td colSpan={allocColSpan}><ErrorState message={error} onRetry={() => { void loadAssets(); }} /></td></tr>
                    ) : allocationPaging.visibleRows.length === 0 ? (
                      <tr>
                        <td colSpan={allocColSpan}>
                          <div className="client-empty-state" role="status">
                            <Inbox size={28} aria-hidden="true" />
                            <span>No data available</span>
                          </div>
                        </td>
                      </tr>
                    ) : allocationPaging.visibleRows.map((asset, index) => (
                      <tr key={asset.id} {...clickableRowProps(() => setViewingAllocation(asset))}>
                        <td className="ui-serial-number">{(allocationPaging.page - 1) * allocationPaging.pageSize + index + 1}</td>
                        {allocColVisible('External Asset ID') && <td>{asset.assetNumber || '—'}</td>}
                        {allocColVisible('Name') && <td>{asset.name || '—'}</td>}
                        {allocColVisible('Asset Type') && <td>{asset.assetType || '—'}</td>}
                        {allocColVisible('Asset Status') && (
                          <td><span className={`loan-status-pill ${statusPillClass(asset.status)}`}>{statusLabel(asset.status)}</span></td>
                        )}
                        {allocColVisible('Serial Number') && <td>{asset.serialNumber || '—'}</td>}
                        {allocColVisible('Supplier Name') && <td>{asset.supplierName || '—'}</td>}
                        {allocColVisible('Supplier Company') && <td>{asset.supplierCompany || '—'}</td>}
                        {allocColVisible('Supplier Address') && <td>{asset.supplierAddress || '—'}</td>}
                        {allocColVisible('Entry Date') && <td>{asset.entryDate ? formatDate(asset.entryDate) : '—'}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {allocationPaging.pagination}
              </div>
            </>
          )}
        </div>
      </section>

      <DialogShell
        title="Details"
        className="asset-editor-modal"
        open={showAssetTypeDialog}
        onClose={closeAddDialog}
        footer={(
          <>
            <ActionButton type="button" icon={<X />} className="button-secondary" onClick={closeAddDialog}>
              Cancel
            </ActionButton>
            <ActionButton
              type="button"
              icon={<Save />}
              className="button-primary"
              disabled
              title="Saving standalone asset types is unavailable until the backend asset-type endpoint is added. Create fixed assets with a type on the Fixed Assets page."
            >
              Save
            </ActionButton>
          </>
        )}
      >
        <fieldset className="asset-editor-form">
          <legend>Asset type details</legend>
          <label className="asset-field-full">
            <span className="required-label-text">Asset name <span className="required-marker" aria-hidden="true">*</span></span>
            <input type="text" required value={draftName} onChange={(e) => setDraftName(e.target.value)} placeholder="Enter asset type name" />
          </label>
          <label>
            <span>Residual Value</span>
            <input type="number" min="0" value={draftResidual} onChange={(e) => setDraftResidual(e.target.value)} />
          </label>
          <label>
            <span className="required-label-text">Rate (%) <span className="required-marker" aria-hidden="true">*</span></span>
            <input type="number" min="0" max="100" value={draftRate} onChange={(e) => setDraftRate(e.target.value)} required placeholder="Enter rate percentage (0 to 100)" />
          </label>
          <PopupSelect
            ariaLabel="Ledger"
            label="Ledger *"
            value={draftLedgerId}
            options={ledgerSelectOptions}
            onChange={setDraftLedgerId}
            floatingMenu
            disabled={ledgersLoading || ledgers.length === 0}
          />
          <PopupSelect
            ariaLabel="Depreciation Ledger"
            label="Depreciation Ledger *"
            value={draftDepLedgerId}
            options={ledgerSelectOptions}
            onChange={setDraftDepLedgerId}
            floatingMenu
            disabled={ledgersLoading || ledgers.length === 0}
          />
          <p className="asset-field-full asset-import-preview-note">
            Standalone asset-type creation is not yet enabled on the server. To record assets by type today, add them on the Fixed Assets page.
          </p>
        </fieldset>
      </DialogShell>

      <RecordDetailModal
        open={viewingType !== null}
        title={viewingType ? viewingType.name : 'Asset type details'}
        onClose={() => setViewingType(null)}
        sections={viewingType ? [{
          title: 'Asset type summary',
          fields: [
            { label: 'Asset type', value: viewingType.name },
            { label: 'Linked assets', value: String(viewingType.count) },
            { label: 'Ledger', value: viewingType.ledger || '—' },
          ],
        }] : []}
      />

      <RecordDetailModal
        open={viewingAllocation !== null}
        title={viewingAllocation ? viewingAllocation.name : 'Asset allocation details'}
        onClose={() => setViewingAllocation(null)}
        sections={viewingAllocation ? [{
          title: 'Asset allocation',
          fields: [
            { label: 'External asset ID', value: viewingAllocation.assetNumber || '—' },
            { label: 'Name', value: viewingAllocation.name },
            { label: 'Asset type', value: viewingAllocation.assetType || '—' },
            { label: 'Status', value: <span className={`loan-status-pill ${statusPillClass(viewingAllocation.status)}`}>{statusLabel(viewingAllocation.status)}</span> },
            { label: 'Serial number', value: viewingAllocation.serialNumber || '—' },
            { label: 'Entry date', value: formatDate(viewingAllocation.entryDate) },
            { label: 'Supplier name', value: viewingAllocation.supplierName || '—' },
            { label: 'Supplier company', value: viewingAllocation.supplierCompany || '—' },
            { label: 'Supplier address', value: viewingAllocation.supplierAddress || '—', wide: true },
          ],
        }] : []}
      />
    </>
  );
}
