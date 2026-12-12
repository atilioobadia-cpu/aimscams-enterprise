import { useState } from 'react';
import { Plus, TableColumnsSplit, Search, RotateCcw, ArrowLeft, Save } from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import { PopupSelect } from '../ui/PopupSelect';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { usePagedRows } from '../ui/Pagination';
import { PageTabs } from '../ui/PageTabs';
import { Modal } from '../ui/Modal';
import '../accounts/loan-applications.css';
import './asset-forms.css';

const assetTypeColumns = ['Name', 'Ledger', 'Actions'] as const;
const assetAllocationColumns = ['External Asset ID', 'Name', 'Asset Type', 'Asset Status', 'Serial Number', 'Supplier Name', 'Supplier Address', 'Supplier Company', 'Entry Date', 'Department', 'User', 'Actions'] as const;



export default function AssetTypesPage() {
  const [tab, setTab] = useState<'type' | 'allocation'>('type');
  const [search, setSearch] = useState('');
  const [showAssetTypeDialog, setShowAssetTypeDialog] = useState(false);
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleTypeColumns, setVisibleTypeColumns] = useState<Set<string>>(new Set(assetTypeColumns));
  const [visibleAllocationColumns, setVisibleAllocationColumns] = useState<Set<string>>(new Set(assetAllocationColumns));
  const [allocationName, setAllocationName] = useState('');
  const [allocationType, setAllocationType] = useState('');
  const { pagination: typePagination } = usePagedRows([], 'Asset types', 'asset types');
  const { pagination: allocationPagination } = usePagedRows([], 'Asset allocations', 'allocations');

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

  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>Asset types</h1>
        </div>
        <div className="panel-actions">
            <ActionButton type="button" icon={<Plus />} className="button-primary" onClick={() => setShowAssetTypeDialog(true)}>Add asset type</ActionButton>
        </div>
      </div>
      <section className="shell-panel" aria-label="Asset types">
        <PageTabs idPrefix="asset-management" ariaLabel="Asset management sections" options={[{ value: 'type', label: 'Asset types' }, { value: 'allocation', label: 'Asset allocations' }]} value={tab} onChange={(next) => { setTab(next); setShowColumnMenu(false); }} />

        <div id="asset-management-panel" aria-labelledby={`asset-management-tab-${tab}`} role="tabpanel">
        {tab === 'type' && (
          <>
            <div className="clients-filters accounts-list-filters accounts-compact-filters">
              <label className="clients-search accounts-search"><span className="accounts-filter-label">Search</span><span className="clients-search-field"><Search size={16} aria-hidden="true" /><input type="search" name="search-asset-types" aria-label="Search asset types" value={search} placeholder="Search asset types" onChange={(event) => setSearch(event.target.value)} /></span></label>
              <div className="accounts-filter-actions">
              <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={() => setSearch('')}>Clear filters</ActionButton>
              <button type="button" className="button-secondary accounts-columns-toggle" onClick={() => setShowColumnMenu((v) => !v)} aria-label="Show or hide columns" title="Columns" aria-expanded={showColumnMenu} aria-controls="asset-type-columns">
                <TableColumnsSplit size={16} aria-hidden="true" />
              </button>
              </div>
            </div>
            <ColumnVisibilityMenu open={showColumnMenu} id="asset-type-columns">{assetTypeColumns.map((column) => <label key={column} className="clients-column-option"><input type="checkbox" checked={visibleTypeColumns.has(column)} onChange={() => toggleTypeColumn(column)} />{column}</label>)}</ColumnVisibilityMenu>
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
                  <tr>
                    <td colSpan={assetTypeColumns.filter(typeColVisible).length + 1} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>Asset types will appear here when asset management is connected.</td>
                  </tr>
                </tbody>
              </table>
              {typePagination}
            </div>
          </>
        )}

        {tab === 'allocation' && (
          <>
            <div className="clients-filters accounts-list-filters accounts-compact-filters">
              <label className="clients-search accounts-search"><span className="accounts-filter-label">Search</span><span className="clients-search-field"><Search size={16} aria-hidden="true" /><input type="search" name="search-asset-allocations" aria-label="Search asset allocations" value={search} placeholder="Search allocations" onChange={(event) => setSearch(event.target.value)} /></span></label>
              <label className="accounts-search"><span className="accounts-filter-label">Name</span><span className="clients-search-field"><input type="search" name="search-allocation-name" aria-label="Search asset allocations by name" value={allocationName} placeholder="Name" onChange={(event) => setAllocationName(event.target.value)} /></span></label>
              <PopupSelect ariaLabel="Asset type filter" label="Asset type" value={allocationType} options={[{ value: '', label: 'Asset types unavailable' }]} onChange={setAllocationType} floatingMenu disabled />
              <div className="accounts-filter-actions">
              <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={() => { setSearch(''); setAllocationName(''); setAllocationType(''); }}>Clear filters</ActionButton>
              <button type="button" className="button-secondary accounts-columns-toggle" onClick={() => setShowColumnMenu((v) => !v)} aria-label="Show or hide columns" title="Columns" aria-expanded={showColumnMenu} aria-controls="asset-allocation-columns">
                <TableColumnsSplit size={16} aria-hidden="true" />
              </button>
              </div>
            </div>
            <ColumnVisibilityMenu open={showColumnMenu} id="asset-allocation-columns">{assetAllocationColumns.map((column) => <label key={column} className="clients-column-option"><input type="checkbox" checked={visibleAllocationColumns.has(column)} onChange={() => toggleAllocationColumn(column)} />{column}</label>)}</ColumnVisibilityMenu>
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
                  <tr>
                    <td colSpan={assetAllocationColumns.filter(allocColVisible).length + 1} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>Asset allocations will appear here when fixed-asset records are connected.</td>
                  </tr>
                </tbody>
              </table>
              {allocationPagination}
            </div>
          </>
        )}
        </div>
      </section>

      <Modal
        title="Add asset type"
        className="asset-editor-modal"
        open={showAssetTypeDialog}
        onClose={() => setShowAssetTypeDialog(false)}
        footer={(
          <>
            <ActionButton type="button" icon={<ArrowLeft />} className="button-secondary" onClick={() => setShowAssetTypeDialog(false)}>Cancel</ActionButton>
            <ActionButton type="button" icon={<Save />} className="button-primary" disabled title="Saving is unavailable until asset type services are connected">Create asset type</ActionButton>
          </>
        )}
      >
        <fieldset className="asset-editor-form">
          <legend>Asset type details</legend>
          <label><span className="required-label-text">Asset name <span className="required-marker" aria-hidden="true">*</span></span><input type="text" required placeholder="Enter asset type name" /></label>
          <label><span>Residual value</span><input type="number" defaultValue="0" /></label>
          <label><span className="required-label-text">Rate (%) <span className="required-marker" aria-hidden="true">*</span></span><input type="number" min="0" max="100" defaultValue="0" required placeholder="Enter rate percentage (0 to 100)" /></label>
          <PopupSelect ariaLabel="Ledger" label="Ledger *" value="" options={[{ value: '', label: 'Ledger options unavailable' }]} onChange={() => undefined} floatingMenu disabled />
          <PopupSelect ariaLabel="Depreciation ledger" label="Depreciation ledger *" value="" options={[{ value: '', label: 'Ledger options unavailable' }]} onChange={() => undefined} floatingMenu disabled />
        </fieldset>
      </Modal>
    </>
  );
}
