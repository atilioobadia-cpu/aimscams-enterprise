import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Inbox,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  TableColumnsSplit,
  Upload,
  X,
} from 'lucide-react';
import { apiGet, apiRequest, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { DatePicker } from '../ui/DatePicker';
import { DialogShell } from '../ui/DialogShell';
import { downloadCsv } from '../ui/download';
import { formatDate } from '../ui/format';
import { notify } from '../ui/notify';
import { usePagedRows } from '../ui/Pagination';
import { PopupSelect } from '../ui/PopupSelect';
import { RecordDetailModal } from '../ui/RecordDetailModal';
import { clickableRowProps } from '../ui/rowClick';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import '../accounts/loan-applications.css';
import './asset-forms.css';

type FixedAsset = {
  id: string;
  name: string;
  assetNumber: string;
  assetType: string;
  status: string;
  purchaseDate: string;
  entryDate: string;
  assetValueMinorUnits: number;
  increaseInValueMinorUnits: number;
  accumulatedDepreciationMinorUnits: number;
  fairBookValueMinorUnits: number | null;
  supplierName: string | null;
};

type AssetDraft = {
  name: string;
  assetNumber: string;
  assetType: string;
  status: string;
  purchaseDate: string;
  entryDate: string;
  assetValue: string;
  description: string;
  serialNumber: string;
  warrantyExpiry: string;
  paymentMethod: string;
  increaseInValue: string;
  increaseInValueDate: string;
  depreciationMethod: string;
  averagingMethod: string;
  effectiveLifeYears: string;
  depreciationDuringYear: string;
  accumulatedDepreciation: string;
  fairBookValue: string;
  supplierName: string;
  supplierCompany: string;
  supplierAddress: string;
};

const EMPTY_DRAFT: AssetDraft = {
  name: '',
  assetNumber: '',
  assetType: '',
  status: 'PURCHASED',
  purchaseDate: '',
  entryDate: '',
  assetValue: '',
  description: '',
  serialNumber: '',
  warrantyExpiry: '',
  paymentMethod: 'CASH',
  increaseInValue: '0',
  increaseInValueDate: '',
  depreciationMethod: 'NONE',
  averagingMethod: 'MONTHLY',
  effectiveLifeYears: '',
  depreciationDuringYear: '0',
  accumulatedDepreciation: '0',
  fairBookValue: '',
  supplierName: '',
  supplierCompany: '',
  supplierAddress: '',
};

const ALL_COLUMNS = [
  'Asset name',
  'Asset number',
  'Asset type',
  'Status',
  'Purchase date',
  'Entry date',
  'Asset value (TZS)',
] as const;

const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'PURCHASED', label: 'Purchased asset' },
  { value: 'FIXED_GRANT', label: 'Fixed grant asset' },
];

const SAMPLE_HEADERS = ['name', 'assetType', 'status', 'purchaseDate', 'entryDate', 'assetValue', 'serialNumber', 'supplierName'] as const;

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

function statusPillClass(value: string) {
  return value === 'FIXED_GRANT' ? 'is-pending' : 'is-active';
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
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
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(() => new Set(ALL_COLUMNS));
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [draft, setDraft] = useState<AssetDraft>(EMPTY_DRAFT);

  // Import Fixed Assets dialog state
  const [showImportDialog, setShowImportDialog] = useState(false);
  const [viewingAsset, setViewingAsset] = useState<FixedAsset | null>(null);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const loadAssets = (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    setForbidden(false);
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (assetStatus) params.set('status', assetStatus);
    return apiGet<FixedAsset[]>(`/api/accounting/fixed-assets${params.size ? `?${params}` : ''}`, signal)
      .then((rows) => { if (!signal?.aborted) setAssets(Array.isArray(rows) ? rows : []); })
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
      .then((rows) => { if (!controller.signal.aborted) setAssets(Array.isArray(rows) ? rows : []); })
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
  const colSpan = ALL_COLUMNS.filter(colVisible).length + 1;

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

  function closeImportDialog() {
    if (importing) return;
    setShowImportDialog(false);
    setImportFile(null);
    setImportError(null);
    if (importInputRef.current) importInputRef.current.value = '';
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
          name: draft.name,
          assetNumber: draft.assetNumber,
          assetType: draft.assetType,
          status: draft.status,
          purchaseDate: draft.purchaseDate,
          entryDate: draft.entryDate,
          assetValueMinorUnits: toMinorUnits(draft.assetValue) ?? 0,
          description: draft.description,
          serialNumber: draft.serialNumber,
          warrantyExpiry: draft.warrantyExpiry || null,
          paymentMethod: draft.paymentMethod,
          increaseInValueMinorUnits: toMinorUnits(draft.increaseInValue) ?? 0,
          increaseInValueDate: draft.increaseInValueDate || null,
          depreciationMethod: draft.depreciationMethod,
          averagingMethod: draft.averagingMethod,
          effectiveLifeYears: draft.effectiveLifeYears ? Number(draft.effectiveLifeYears) : null,
          depreciationDuringYearMinorUnits: toMinorUnits(draft.depreciationDuringYear) ?? 0,
          accumulatedDepreciationMinorUnits: toMinorUnits(draft.accumulatedDepreciation) ?? 0,
          fairBookValueMinorUnits: toMinorUnits(draft.fairBookValue, true),
          supplierName: draft.supplierName,
          supplierCompany: draft.supplierCompany,
          supplierAddress: draft.supplierAddress,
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

  async function handleImportCsv() {
    if (!importFile) {
      setImportError('Select a CSV file before importing.');
      return;
    }
    setImporting(true);
    setImportError(null);
    try {
      const text = await importFile.text();
      const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
      if (lines.length < 2) {
        setImportError('The CSV file must contain a header row and at least one asset row.');
        setImporting(false);
        return;
      }
      const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
      const idx = (name: string) => headers.indexOf(name.toLowerCase());
      let created = 0;
      let failed = 0;
      for (const line of lines.slice(1)) {
        const cols = parseCsvLine(line);
        const name = cols[idx('name')] ?? '';
        const assetType = cols[idx('assetType')] ?? '';
        const status = (cols[idx('status')] || 'PURCHASED').toUpperCase();
        const purchaseDate = cols[idx('purchaseDate')] ?? '';
        const entryDate = cols[idx('entryDate')] || purchaseDate;
        const assetValue = cols[idx('assetValue')] ?? '';
        if (!name || !assetType || !purchaseDate || !assetValue) {
          failed += 1;
          continue;
        }
        try {
          await apiRequest<FixedAsset>('/api/accounting/fixed-assets', {
            method: 'POST',
            body: {
              name,
              assetNumber: '',
              assetType,
              status: status === 'FIXED_GRANT' ? 'FIXED_GRANT' : 'PURCHASED',
              purchaseDate,
              entryDate,
              assetValueMinorUnits: toMinorUnits(assetValue) ?? 0,
              description: '',
              serialNumber: cols[idx('serialNumber')] ?? '',
              warrantyExpiry: null,
              paymentMethod: 'CASH',
              increaseInValueMinorUnits: 0,
              increaseInValueDate: null,
              depreciationMethod: 'NONE',
              averagingMethod: 'MONTHLY',
              effectiveLifeYears: null,
              depreciationDuringYearMinorUnits: 0,
              accumulatedDepreciationMinorUnits: 0,
              fairBookValueMinorUnits: null,
              supplierName: cols[idx('supplierName')] ?? '',
              supplierCompany: '',
              supplierAddress: '',
            },
          });
          created += 1;
        } catch {
          failed += 1;
        }
      }
      if (created > 0) {
        notify.success({ title: 'Fixed assets imported', message: `Created ${created} asset(s)${failed > 0 ? `, ${failed} skipped` : ''}.` });
      } else {
        setImportError(`No assets could be imported (${failed} row(s) failed validation or server check).`);
        setImporting(false);
        return;
      }
      setImporting(false);
      closeImportDialog();
      await loadAssets();
    } catch {
      setImportError('Could not read the selected CSV file.');
      setImporting(false);
    }
  }

  function downloadSampleFile() {
    downloadCsv('fixed-assets-sample.csv', SAMPLE_HEADERS, [
      ['Office Laptop', 'Computers', 'PURCHASED', '2026-12-01', '2026-12-01', '1850000', 'SN-001', 'Example Supplier'],
    ]);
  }

  const field = <K extends keyof AssetDraft>(key: K, value: AssetDraft[K]) => setDraft((current) => ({ ...current, [key]: value }));

  return (
    <>
      <div className="shell-heading loans-page-heading">
        <div>
          <h1>
            <Building2 className="loans-title-icon" size={22} aria-hidden="true" />
            Fixed Assets
          </h1>
        </div>
        <div className="accounts-heading-actions panel-actions">
          <ActionButton
            type="button"
            icon={<Plus />}
            className="accounts-outline-action"
            onClick={() => { setSaveError(null); setShowAddDialog(true); }}
          >
            Add Fixed Asset
          </ActionButton>
          <ActionButton
            type="button"
            icon={<Upload />}
            className="accounts-outline-action"
            onClick={() => { setImportError(null); setShowImportDialog(true); }}
          >
            Import
          </ActionButton>
        </div>
      </div>

      <section className="shell-panel" aria-label="Fixed assets">
        <div className="clients-filters accounts-list-filters asset-filter-bar accounts-compact-filters">
          <label className="clients-search accounts-search">
            <span className="accounts-filter-label">Search</span>
            <span className="clients-search-field">
              <Search size={16} aria-hidden="true" />
              <input
                type="search"
                name="search-fixed-assets"
                aria-label="Search fixed assets"
                value={search}
                placeholder="Search fixed assets"
                onChange={(event) => setSearch(event.target.value)}
              />
            </span>
          </label>
          <div className="asset-list-status">
            <PopupSelect
              ariaLabel="Asset status filter"
              label="Status"
              value={assetStatus}
              options={STATUS_OPTIONS}
              onChange={setAssetStatus}
              floatingMenu
            />
          </div>
          <div className="accounts-filter-actions">
            <ActionButton
              type="button"
              icon={<RotateCcw />}
              className="button-secondary"
              onClick={() => { setSearch(''); setAssetStatus(''); }}
            >
              Clear filters
            </ActionButton>
            <ActionButton type="button" icon={<RefreshCw />} className="button-secondary" onClick={() => { void loadAssets(); }}>
              Refresh
            </ActionButton>
            <button
              type="button"
              className="button-secondary accounts-columns-toggle"
              onClick={() => setShowColumnMenu((value) => !value)}
              aria-label="Show or hide columns"
              title="Columns"
              aria-expanded={showColumnMenu}
              aria-controls="fixed-asset-columns"
            >
              <TableColumnsSplit size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
        <ColumnVisibilityMenu open={showColumnMenu} id="fixed-asset-columns">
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
                {ALL_COLUMNS.map((column) => colVisible(column) && (
                  <th key={column} scope="col" className={column === 'Asset value (TZS)' ? 'loan-money-cell' : undefined}>
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={colSpan}><LoadingState label="Loading fixed assets" /></td></tr>
              ) : forbidden ? (
                <tr><td colSpan={colSpan}><ForbiddenState /></td></tr>
              ) : error ? (
                <tr><td colSpan={colSpan}><ErrorState message={error} onRetry={() => { void loadAssets(); }} /></td></tr>
              ) : visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={colSpan}>
                    <div className="client-empty-state" role="status">
                      <Inbox size={28} aria-hidden="true" />
                      <span>No data available</span>
                    </div>
                  </td>
                </tr>
              ) : visibleRows.map((asset, index) => (
                <tr key={asset.id} {...clickableRowProps(() => setViewingAsset(asset))}>
                  <td className="ui-serial-number">{(page - 1) * pageSize + index + 1}</td>
                  {colVisible('Asset name') && <td>{asset.name}</td>}
                  {colVisible('Asset number') && <td>{asset.assetNumber}</td>}
                  {colVisible('Asset type') && <td>{asset.assetType}</td>}
                  {colVisible('Status') && (
                    <td><span className={`loan-status-pill ${statusPillClass(asset.status)}`}>{statusLabel(asset.status)}</span></td>
                  )}
                  {colVisible('Purchase date') && <td>{formatDate(asset.purchaseDate)}</td>}
                  {colVisible('Entry date') && <td>{formatDate(asset.entryDate)}</td>}
                  {colVisible('Asset value (TZS)') && <td className="loan-money-cell">{money(asset.assetValueMinorUnits)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
          {pagination}
        </div>
      </section>

      <RecordDetailModal
        open={viewingAsset !== null}
        title={viewingAsset ? viewingAsset.name : 'Fixed asset details'}
        onClose={() => setViewingAsset(null)}
        sections={viewingAsset ? [{
          title: 'Asset summary',
          fields: [
            { label: 'Asset name', value: viewingAsset.name },
            { label: 'Asset number', value: viewingAsset.assetNumber || '—' },
            { label: 'Asset type', value: viewingAsset.assetType || '—' },
            { label: 'Status', value: <span className={`loan-status-pill ${statusPillClass(viewingAsset.status)}`}>{statusLabel(viewingAsset.status)}</span> },
            { label: 'Purchase date', value: formatDate(viewingAsset.purchaseDate) },
            { label: 'Entry date', value: formatDate(viewingAsset.entryDate) },
            { label: 'Asset value (TZS)', value: money(viewingAsset.assetValueMinorUnits) },
            { label: 'Increase in value', value: money(viewingAsset.increaseInValueMinorUnits) },
            { label: 'Accumulated depreciation', value: money(viewingAsset.accumulatedDepreciationMinorUnits) },
            { label: 'Fair / book value', value: viewingAsset.fairBookValueMinorUnits != null ? money(viewingAsset.fairBookValueMinorUnits) : '—' },
            { label: 'Supplier', value: viewingAsset.supplierName || '—', wide: true },
          ],
        }] : []}
      />

      <DialogShell
        title="Add Fixed Asset"
        className="asset-editor-modal"
        open={showAddDialog}
        onClose={closeDialog}
        footer={(
          <>
            <ActionButton type="button" icon={<X />} className="button-secondary" onClick={closeDialog} disabled={saving}>
              Cancel
            </ActionButton>
            <ActionButton type="button" icon={<Save />} className="button-primary" onClick={() => { void createAsset(); }} disabled={saving}>
              {saving ? 'Saving…' : 'Save'}
            </ActionButton>
          </>
        )}
      >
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

      <DialogShell
        title="Import Fixed Assets"
        className="asset-import-modal"
        open={showImportDialog}
        onClose={closeImportDialog}
        footer={(
          <>
            <ActionButton type="button" icon={<X />} className="button-secondary" onClick={closeImportDialog} disabled={importing}>
              Cancel
            </ActionButton>
            <ActionButton
              type="button"
              icon={<Upload />}
              className="button-primary"
              disabled={importing || !importFile}
              onClick={() => { void handleImportCsv(); }}
            >
              {importing ? 'Importing…' : 'Import'}
            </ActionButton>
          </>
        )}
      >
        <div className="asset-import-body">
          <div className="asset-import-picker-row">
            <input
              ref={importInputRef}
              type="file"
              accept=".csv,text/csv"
              className="asset-import-file-input"
              aria-label="Fixed assets CSV file"
              onChange={(event) => {
                setImportFile(event.target.files?.[0] ?? null);
                setImportError(null);
              }}
            />
            <button
              type="button"
              className="asset-select-file-btn"
              onClick={() => importInputRef.current?.click()}
            >
              <Upload size={15} aria-hidden="true" />
              Select File
            </button>
            <span className="asset-import-file-name">
              {importFile ? importFile.name : 'No file chosen'}
            </span>
          </div>
          <p className="asset-import-hint">
            <span>Supported: .csv (max 5MB)</span>
            <button type="button" className="asset-import-sample-link" onClick={downloadSampleFile}>
              Download sample file
            </button>
          </p>
          {importError && <p className="form-error" role="alert">{importError}</p>}
        </div>
      </DialogShell>
    </>
  );
}
