import { useState } from 'react';
import { Plus, TableColumnsSplit, Search, RotateCcw, Upload, ArrowLeft, Save } from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { usePagedRows } from '../ui/Pagination';
import { Modal } from '../ui/Modal';
import { PopupSelect } from '../ui/PopupSelect';
import '../accounts/loan-applications.css';
import './asset-forms.css';

const ALL_COLUMNS = ['Asset name', 'Asset number', 'Asset type', 'Purchase date', 'Entry date', 'Purchase price (TZS)', 'Actions'] as const;

export default function FixedAssetsPage() {
  const [search, setSearch] = useState('');
  const [assetStatus, setAssetStatus] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [depreciationMethod, setDepreciationMethod] = useState('');
  const [averagingMethod, setAveragingMethod] = useState('');

  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(new Set(ALL_COLUMNS));
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showImportDialog, setShowImportDialog] = useState(false);

  function toggleColumn(column: string) {
    setVisibleColumns((prev) => {
      const next = new Set(prev);
      if (next.has(column)) next.delete(column); else next.add(column);
      return next;
    });
  }

  const colVisible = (name: string) => visibleColumns.has(name);
  const { pagination } = usePagedRows([], 'Fixed assets', 'fixed assets');

  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>Fixed assets</h1>
        </div>
        <div className="panel-actions">
            <ActionButton type="button" icon={<Plus />} className="button-primary" onClick={() => setShowAddDialog(true)}>Add fixed asset</ActionButton>
            <ActionButton type="button" icon={<Upload />} className="button-secondary" onClick={() => setShowImportDialog(true)}>Import assets</ActionButton>
        </div>
      </div>
      <section className="shell-panel" aria-label="Fixed assets">
        <div className="clients-filters accounts-list-filters accounts-compact-filters">
          <label className="clients-search accounts-search"><span className="accounts-filter-label">Search</span><span className="clients-search-field"><Search size={16} aria-hidden="true" /><input type="search" name="search-fixed-assets" aria-label="Search fixed assets" value={search} placeholder="Search fixed assets" onChange={(event) => setSearch(event.target.value)} /></span></label>
          <div className="accounts-filter-actions">
          <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={() => setSearch('')}>Clear filters</ActionButton>
          <button type="button" className="button-secondary accounts-columns-toggle" onClick={() => setShowColumnMenu((v) => !v)} aria-label="Show or hide columns" title="Columns" aria-expanded={showColumnMenu} aria-controls="fixed-asset-columns">
            <TableColumnsSplit size={16} aria-hidden="true" />
          </button>
          </div>
        </div>
        <ColumnVisibilityMenu open={showColumnMenu} id="fixed-asset-columns">{ALL_COLUMNS.map((column) => <label key={column} className="clients-column-option"><input type="checkbox" checked={visibleColumns.has(column)} onChange={() => toggleColumn(column)} />{column}</label>)}</ColumnVisibilityMenu>
        <div className="loan-applications-table-wrap">
          <table className="loan-applications-table">
            <thead>
              <tr>
                <th scope="col" className="ui-serial-number">S/N</th>
                {ALL_COLUMNS.map((col) => (
                  colVisible(col) && <th key={col} scope="col">{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td colSpan={ALL_COLUMNS.filter(colVisible).length + 1} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>Fixed assets will appear here when the fixed-asset service is connected.</td>
              </tr>
            </tbody>
          </table>
          {pagination}
        </div>
      </section>

      <Modal
        title="Add fixed asset"
        className="asset-editor-modal"
        open={showAddDialog}
        onClose={() => setShowAddDialog(false)}
        footer={(
          <>
            <ActionButton type="button" icon={<ArrowLeft />} className="button-secondary" onClick={() => setShowAddDialog(false)}>Cancel</ActionButton>
            <ActionButton type="button" icon={<Save />} className="button-primary" disabled title="Saving is unavailable until fixed-asset services are connected">Create fixed asset</ActionButton>
          </>
        )}
      >
        <fieldset className="asset-editor-form">
                <legend>Asset details</legend>
                <label><span className="required-label-text">Asset name <span className="required-marker" aria-hidden="true">*</span></span><input type="text" required placeholder="Enter asset name" /></label>
                <label><span className="required-label-text">Asset / invoice number <span className="required-marker" aria-hidden="true">*</span></span><input type="text" required placeholder="FA-0001" /></label>
                <label htmlFor="asset-purchase-date"><span className="required-label-text">Asset purchase date <span className="required-marker" aria-hidden="true">*</span></span><DatePicker id="asset-purchase-date" required /></label>
                <label htmlFor="asset-entry-date"><span className="required-label-text">Asset entry date <span className="required-marker" aria-hidden="true">*</span></span><DatePicker id="asset-entry-date" required /></label>
                <label><span className="required-label-text">Asset value <span className="required-marker" aria-hidden="true">*</span></span><input type="number" defaultValue="0" required placeholder="Enter asset value" /></label>
                <PopupSelect ariaLabel="Asset type" label="Asset type *" value="" options={[{ value: '', label: 'Asset type options unavailable' }]} onChange={() => undefined} floatingMenu disabled />
                <PopupSelect ariaLabel="Asset status" label="Asset status *" value={assetStatus} options={[
                  { value: '', label: 'Select asset status' },
                  { value: 'PURCHASED', label: 'Purchased Asset' },
                  { value: 'FIXED_GRANT', label: 'Fixed Grant Asset' },
                ]} onChange={setAssetStatus} floatingMenu />
                <label><span>Description</span><textarea></textarea></label>
                <label><span>Serial number</span><input type="text" /></label>
                <label htmlFor="asset-warranty-expiry"><span>Warranty expiry</span><DatePicker id="asset-warranty-expiry" /></label>
                <PopupSelect ariaLabel="Creditor ledger" label="Creditor's ledger" value="" options={[{ value: '', label: 'Ledger options unavailable' }]} onChange={() => undefined} floatingMenu disabled />
                <PopupSelect ariaLabel="Payment method" label="Payment method" value={paymentMethod} options={[
                  { value: 'CASH', label: 'Cash' }, { value: 'JOURNAL', label: 'Journal' },
                ]} onChange={setPaymentMethod} floatingMenu />
                <label><span>Increase in value</span><input type="number" defaultValue="0" /></label>
                <label htmlFor="asset-value-increase-date"><span>Increase in value entry date</span><DatePicker id="asset-value-increase-date" /></label>
                <PopupSelect ariaLabel="Depreciation method" label="Depreciation method *" value={depreciationMethod} options={[
                  { value: '', label: 'Select depreciation method' }, { value: 'NONE', label: 'No depreciation' },
                  { value: 'STRAIGHT_LINE', label: 'Straight line' }, { value: 'DIMINISHING_BALANCE', label: 'Diminishing Balance' },
                ]} onChange={setDepreciationMethod} floatingMenu />
                <PopupSelect ariaLabel="Averaging method" label="Averaging method *" value={averagingMethod} options={[
                  { value: '', label: 'Select averaging method' }, { value: 'MONTHLY', label: 'Monthly' }, { value: 'YEARLY', label: 'Yearly' },
                ]} onChange={setAveragingMethod} floatingMenu />
                <label><span>Effective life (years)</span><input type="number" defaultValue="0" /></label>
                <label><span>Depreciation during the year</span><input type="number" defaultValue="0" /></label>
                <label><span>Accumulated depreciation</span><input type="number" defaultValue="0" /></label>
                <label><span>Fair / book value</span><input type="number" defaultValue="0" /></label>
                <label><span>Supplier name</span><input type="text" /></label>
                <label><span>Supplier company</span><input type="text" /></label>
                <label className="asset-field-full"><span>Supplier address</span><textarea></textarea></label>
        </fieldset>
      </Modal>

      <Modal
        title="Import fixed assets"
        open={showImportDialog}
        onClose={() => setShowImportDialog(false)}
        footer={(
          <>
            <ActionButton type="button" icon={<ArrowLeft />} className="button-secondary" onClick={() => setShowImportDialog(false)}>Close</ActionButton>
            <ActionButton type="button" icon={<Upload />} className="button-primary" disabled title="Import is unavailable until the fixed asset import service is connected">Import assets</ActionButton>
          </>
        )}
      >
            <p className="asset-import-unavailable">A verified fixed-asset import template and upload service are not connected yet. Import steps will appear here when the asset model and API are available.</p>
      </Modal>
    </>
  );
}
