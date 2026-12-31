import { useEffect, useMemo, useState } from 'react';
import { Plus, TableColumnsSplit, Search, RotateCcw, ArrowLeft, Save } from 'lucide-react';
import { apiGet, apiRequest, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { usePagedRows } from '../ui/Pagination';
import { DialogShell } from '../ui/DialogShell';
import { PopupSelect } from '../ui/PopupSelect';
import { formatDate } from '../ui/format';
import { notify } from '../ui/notify';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import '../accounts/loan-applications.css';
import './asset-forms.css';

type FixedAsset = {
  id: string; name: string; assetNumber: string; assetType: string; status: string;
  purchaseDate: string; entryDate: string; assetValueMinorUnits: number;
  increaseInValueMinorUnits: number; accumulatedDepreciationMinorUnits: number;
  fairBookValueMinorUnits: number | null; supplierName: string | null;
};

type AssetDraft = {
  name: string; assetNumber: string; assetType: string; status: string;
  purchaseDate: string; entryDate: string; assetValue: string; description: string;
  serialNumber: string; warrantyExpiry: string; paymentMethod: string;
  increaseInValue: string; increaseInValueDate: string; depreciationMethod: string;
  averagingMethod: string; effectiveLifeYears: string; depreciationDuringYear: string;
  accumulatedDepreciation: string; fairBookValue: string; supplierName: string;
  supplierCompany: string; supplierAddress: string;
};

const EMPTY_DRAFT: AssetDraft = {
  name: '', assetNumber: '', assetType: '', status: 'PURCHASED', purchaseDate: '', entryDate: '',
  assetValue: '', description: '', serialNumber: '', warrantyExpiry: '', paymentMethod: 'CASH',
  increaseInValue: '0', increaseInValueDate: '', depreciationMethod: 'NONE', averagingMethod: 'MONTHLY',
  effectiveLifeYears: '', depreciationDuringYear: '0', accumulatedDepreciation: '0', fairBookValue: '',
  supplierName: '', supplierCompany: '', supplierAddress: '',
};

const ALL_COLUMNS = ['Asset name', 'Asset number', 'Asset type', 'Status', 'Purchase date', 'Entry date', 'Asset value (TZS)'] as const;
const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'PURCHASED', label: 'Purchased asset' },
  { value: 'FIXED_GRANT', label: 'Fixed grant asset' },
];

function toMinorUnits(value: string, optional = false): number | null {
  if (!value.trim() && optional) return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) return optional ? null : 0;
  return Math.round(parsed * 100);
}

function money(value: number) {
  return (value / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function statusLabel(value: string) {
  return value === 'FIXED_GRANT' ? 'Fixed grant asset' : 'Purchased asset';
}

export default function FixedAssetsPage() {
  const [search, setSearch] = useState('');
  const [assetStatus, setAssetStatus] = useState('');
  const [assets, setAssets] = useState<FixedAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(new Set(ALL_COLUMNS));
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [draft, setDraft] = useState<AssetDraft>(EMPTY_DRAFT);

  const loadAssets = (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    setForbidden(false);
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (assetStatus) params.set('status', assetStatus);
    return apiGet<FixedAsset[]>(`/api/accounting/fixed-assets${params.size ? `?${params}` : ''}`, signal)
      .then((rows) => { if (!signal?.aborted) setAssets(rows); })
      .catch((cause: unknown) => {
        if (signal?.aborted) return;
        setForbidden(isApiError(cause) && cause.status === 403);
        setError(cause instanceof Error ? cause.message : 'Could not load fixed assets.');
      })
      .finally(() => { if (!signal?.aborted) setLoading(false); });
  };

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setForbidden(false);
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (assetStatus) params.set('status', assetStatus);
    void apiGet<FixedAsset[]>(`/api/accounting/fixed-assets${params.size ? `?${params}` : ''}`, controller.signal)
      .then((rows) => { if (!controller.signal.aborted) setAssets(rows); })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setForbidden(isApiError(cause) && cause.status === 403);
        setError(cause instanceof Error ? cause.message : 'Could not load fixed assets.');
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [search, assetStatus]);

  const rows = useMemo(() => assets, [assets]);
  const { pagination, visibleRows, page, pageSize } = usePagedRows(rows, 'Fixed assets', 'fixed assets');
  const colVisible = (name: string) => visibleColumns.has(name);

  function toggleColumn(column: string) {
    setVisibleColumns((previous) => {
      const next = new Set(previous);
      if (next.has(column)) next.delete(column); else next.add(column);
      return next;
    });
  }

  function closeDialog() {
    if (saving) return;
    setShowAddDialog(false);
    setDraft(EMPTY_DRAFT);
    setSaveError(null);
  }

  async function createAsset() {
    setSaveError(null);
    if (!draft.name.trim() || !draft.assetType.trim() || !draft.purchaseDate || !draft.entryDate || !draft.assetValue.trim()) {
      setSaveError('Complete the required asset details.');
      return;
    }
    if (draft.assetNumber.trim() && !/^\d+$/.test(draft.assetNumber.trim())) {
      setSaveError('Asset number must contain numbers only (for example 9532120001).');
      return;
    }
    const amountFields = [draft.assetValue, draft.increaseInValue, draft.depreciationDuringYear, draft.accumulatedDepreciation, draft.fairBookValue].filter(Boolean);
    if (amountFields.some((value) => !Number.isFinite(Number(value)) || Number(value) < 0)) {
      setSaveError('Enter valid non-negative asset amounts.');
      return;
    }
    setSaving(true);
    try {
      await apiRequest<FixedAsset>('/api/accounting/fixed-assets', {
        method: 'POST',
        body: {
          name: draft.name, assetNumber: draft.assetNumber, assetType: draft.assetType,
          status: draft.status, purchaseDate: draft.purchaseDate, entryDate: draft.entryDate,
          assetValueMinorUnits: toMinorUnits(draft.assetValue) ?? 0, description: draft.description,
          serialNumber: draft.serialNumber, warrantyExpiry: draft.warrantyExpiry || null,
          paymentMethod: draft.paymentMethod, increaseInValueMinorUnits: toMinorUnits(draft.increaseInValue) ?? 0,
          increaseInValueDate: draft.increaseInValueDate || null, depreciationMethod: draft.depreciationMethod,
          averagingMethod: draft.averagingMethod, effectiveLifeYears: draft.effectiveLifeYears ? Number(draft.effectiveLifeYears) : null,
          depreciationDuringYearMinorUnits: toMinorUnits(draft.depreciationDuringYear) ?? 0,
          accumulatedDepreciationMinorUnits: toMinorUnits(draft.accumulatedDepreciation) ?? 0,
          fairBookValueMinorUnits: toMinorUnits(draft.fairBookValue, true), supplierName: draft.supplierName,
          supplierCompany: draft.supplierCompany, supplierAddress: draft.supplierAddress,
        },
      });
      notify.success({ title: 'Fixed asset created', message: draft.name.trim() });
      closeDialog();
      await loadAssets();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Could not create fixed asset.';
      setSaveError(message);
      notify.error({ title: 'Asset could not be saved', message });
    } finally {
      setSaving(false);
    }
  }

  const field = <K extends keyof AssetDraft>(key: K, value: AssetDraft[K]) => setDraft((current) => ({ ...current, [key]: value }));

  return (
    <>
      <div className="shell-heading">
        <h1>Fixed assets</h1>
        <div className="panel-actions">
          <ActionButton type="button" icon={<Plus />} className="button-primary" onClick={() => { setSaveError(null); setShowAddDialog(true); }}>Add fixed asset</ActionButton>
        </div>
      </div>
      <section className="shell-panel" aria-label="Fixed assets">
        <div className="clients-filters accounts-list-filters accounts-compact-filters">
          <label className="clients-search accounts-search"><span className="accounts-filter-label">Search</span><span className="clients-search-field"><Search size={16} aria-hidden="true" /><input type="search" name="search-fixed-assets" aria-label="Search fixed assets" value={search} placeholder="Search fixed assets" onChange={(event) => setSearch(event.target.value)} /></span></label>
          <div className="asset-list-status"><PopupSelect ariaLabel="Asset status filter" value={assetStatus} options={STATUS_OPTIONS} onChange={setAssetStatus} floatingMenu /></div>
          <div className="accounts-filter-actions">
            <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={() => { setSearch(''); setAssetStatus(''); }}>Clear filters</ActionButton>
            <button type="button" className="button-secondary accounts-columns-toggle" onClick={() => setShowColumnMenu((value) => !value)} aria-label="Show or hide columns" title="Columns" aria-expanded={showColumnMenu} aria-controls="fixed-asset-columns"><TableColumnsSplit size={16} aria-hidden="true" /></button>
          </div>
        </div>
        <ColumnVisibilityMenu open={showColumnMenu} id="fixed-asset-columns">{ALL_COLUMNS.map((column) => <label key={column} className="clients-column-option"><input type="checkbox" checked={visibleColumns.has(column)} onChange={() => toggleColumn(column)} />{column}</label>)}</ColumnVisibilityMenu>
        <div className="loan-applications-table-wrap">
          <table className="loan-applications-table">
            <thead><tr><th scope="col" className="ui-serial-number">S/N</th>{ALL_COLUMNS.map((column) => colVisible(column) && <th key={column} scope="col">{column}</th>)}</tr></thead>
            <tbody>
              {loading ? <tr><td colSpan={ALL_COLUMNS.filter(colVisible).length + 1}><LoadingState label="Loading fixed assets" /></td></tr>
                : forbidden ? <tr><td colSpan={ALL_COLUMNS.filter(colVisible).length + 1}><ForbiddenState /></td></tr>
                  : error ? <tr><td colSpan={ALL_COLUMNS.filter(colVisible).length + 1}><ErrorState message={error} onRetry={() => { void loadAssets(); }} /></td></tr>
                    : visibleRows.length === 0 ? <tr><td colSpan={ALL_COLUMNS.filter(colVisible).length + 1} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No fixed assets found.</td></tr>
                      : visibleRows.map((asset, index) => <tr key={asset.id}>
                        <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                        {colVisible('Asset name') && <td>{asset.name}</td>}
                        {colVisible('Asset number') && <td>{asset.assetNumber}</td>}
                        {colVisible('Asset type') && <td>{asset.assetType}</td>}
                        {colVisible('Status') && <td>{statusLabel(asset.status)}</td>}
                        {colVisible('Purchase date') && <td>{formatDate(asset.purchaseDate)}</td>}
                        {colVisible('Entry date') && <td>{formatDate(asset.entryDate)}</td>}
                        {colVisible('Asset value (TZS)') && <td className="report-number-cell">{money(asset.assetValueMinorUnits)}</td>}
                      </tr>)}
            </tbody>
          </table>
          {pagination}
        </div>
      </section>

      <DialogShell title="Add fixed asset" className="asset-editor-modal" open={showAddDialog} onClose={closeDialog} footer={(
        <>
          <ActionButton type="button" icon={<ArrowLeft />} className="button-secondary" onClick={closeDialog} disabled={saving}>Cancel</ActionButton>
          <ActionButton type="button" icon={<Save />} className="button-primary" onClick={() => { void createAsset(); }} disabled={saving}>{saving ? 'Saving…' : 'Create fixed asset'}</ActionButton>
        </>
      )}>
        <fieldset className="asset-editor-form">
          <legend>Asset details</legend>
          {saveError && <div className="asset-field-full"><ErrorState title="Asset could not be saved" message={saveError} /></div>}
          <label><span className="required-label-text">Asset name <span className="required-marker" aria-hidden="true">*</span></span><input value={draft.name} onChange={(event) => field('name', event.target.value)} required maxLength={128} /></label>
          <label><span className="required-label-text">Asset / invoice number (optional)</span><input inputMode="numeric" placeholder="Auto-assigned (e.g. 9532120001)" value={draft.assetNumber} onChange={(event) => field('assetNumber', event.target.value)} maxLength={64} /></label>
          <label><span className="required-label-text">Asset type <span className="required-marker" aria-hidden="true">*</span></span><input value={draft.assetType} onChange={(event) => field('assetType', event.target.value)} required maxLength={128} /></label>
          <PopupSelect ariaLabel="Asset status" label="Asset status *" value={draft.status} options={STATUS_OPTIONS.slice(1)} onChange={(value) => field('status', value)} floatingMenu />
          <label htmlFor="asset-purchase-date"><span className="required-label-text">Purchase date <span className="required-marker" aria-hidden="true">*</span></span><DatePicker id="asset-purchase-date" required value={draft.purchaseDate} onChange={(value) => field('purchaseDate', value)} /></label>
          <label htmlFor="asset-entry-date"><span className="required-label-text">Entry date <span className="required-marker" aria-hidden="true">*</span></span><DatePicker id="asset-entry-date" required value={draft.entryDate} onChange={(value) => field('entryDate', value)} /></label>
          <label><span className="required-label-text">Asset value (TZS) <span className="required-marker" aria-hidden="true">*</span></span><input type="number" min="0" step="0.01" value={draft.assetValue} onChange={(event) => field('assetValue', event.target.value)} required /></label>
          <label><span>Serial number</span><input value={draft.serialNumber} onChange={(event) => field('serialNumber', event.target.value)} maxLength={128} /></label>
          <label htmlFor="asset-warranty-expiry"><span>Warranty expiry</span><DatePicker id="asset-warranty-expiry" value={draft.warrantyExpiry} onChange={(value) => field('warrantyExpiry', value)} /></label>
          <PopupSelect ariaLabel="Payment method" label="Payment method" value={draft.paymentMethod} options={[{ value: 'CASH', label: 'Cash' }, { value: 'JOURNAL', label: 'Journal' }]} onChange={(value) => field('paymentMethod', value)} floatingMenu />
          <label><span>Increase in value (TZS)</span><input type="number" min="0" step="0.01" value={draft.increaseInValue} onChange={(event) => field('increaseInValue', event.target.value)} /></label>
          <label htmlFor="asset-value-increase-date"><span>Increase in value date</span><DatePicker id="asset-value-increase-date" value={draft.increaseInValueDate} onChange={(value) => field('increaseInValueDate', value)} /></label>
          <PopupSelect ariaLabel="Depreciation method" label="Depreciation method" value={draft.depreciationMethod} options={[{ value: 'NONE', label: 'No depreciation' }, { value: 'STRAIGHT_LINE', label: 'Straight line' }, { value: 'DIMINISHING_BALANCE', label: 'Diminishing balance' }]} onChange={(value) => field('depreciationMethod', value)} floatingMenu />
          <PopupSelect ariaLabel="Averaging method" label="Averaging method" value={draft.averagingMethod} options={[{ value: 'MONTHLY', label: 'Monthly' }, { value: 'YEARLY', label: 'Yearly' }]} onChange={(value) => field('averagingMethod', value)} floatingMenu />
          <label><span>Effective life (years)</span><input type="number" min="0" step="1" value={draft.effectiveLifeYears} onChange={(event) => field('effectiveLifeYears', event.target.value)} /></label>
          <label><span>Depreciation this year (TZS)</span><input type="number" min="0" step="0.01" value={draft.depreciationDuringYear} onChange={(event) => field('depreciationDuringYear', event.target.value)} /></label>
          <label><span>Accumulated depreciation (TZS)</span><input type="number" min="0" step="0.01" value={draft.accumulatedDepreciation} onChange={(event) => field('accumulatedDepreciation', event.target.value)} /></label>
          <label><span>Fair / book value (TZS)</span><input type="number" min="0" step="0.01" value={draft.fairBookValue} onChange={(event) => field('fairBookValue', event.target.value)} /></label>
          <label><span>Supplier name</span><input value={draft.supplierName} onChange={(event) => field('supplierName', event.target.value)} maxLength={128} /></label>
          <label><span>Supplier company</span><input value={draft.supplierCompany} onChange={(event) => field('supplierCompany', event.target.value)} maxLength={128} /></label>
          <label className="asset-field-full"><span>Description</span><textarea value={draft.description} onChange={(event) => field('description', event.target.value)} maxLength={2048} /></label>
          <label className="asset-field-full"><span>Supplier address</span><textarea value={draft.supplierAddress} onChange={(event) => field('supplierAddress', event.target.value)} maxLength={512} /></label>
        </fieldset>
      </DialogShell>
    </>
  );
}
