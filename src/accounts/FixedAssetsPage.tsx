import { useState } from 'react';
import { Plus, TableColumnsSplit, Search, RotateCcw, Upload, ArrowLeft, Save, Download } from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { usePagedRows } from '../ui/Pagination';
import { Modal } from '../ui/Modal';
import { PopupSelect } from '../ui/PopupSelect';
import '../accounts/loan-applications.css';

const ALL_COLUMNS = ['Asset name', 'Asset number', 'Asset type', 'Purchase date', 'Entry date', 'Purchase price (TSh)', 'Actions'] as const;

export default function FixedAssetsPage() {
  const [search, setSearch] = useState('');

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
      </div>
      <section className="shell-panel" aria-label="Fixed assets">
        <div className="shell-panel-header">
          <h2 id="fixed-assets-title">Fixed Assets</h2>
          <div className="panel-actions">
            <ActionButton type="button" icon={<Plus />} className="button-primary" onClick={() => setShowAddDialog(true)}>Add fixed asset</ActionButton>
            <ActionButton type="button" icon={<Upload />} className="button-secondary" onClick={() => setShowImportDialog(true)}>Import assets</ActionButton>
          </div>
        </div>
        <div className="clients-filters accounts-list-filters">
          <label className="clients-search accounts-search"><span className="visually-hidden">Search fixed assets</span><span className="clients-search-field"><Search size={16} aria-hidden="true" /><input type="search" value={search} placeholder="Search fixed assets" onChange={(event) => setSearch(event.target.value)} /></span></label>
          <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={() => setSearch('')}>Clear filters</ActionButton>
          <button type="button" className="button-secondary accounts-columns-toggle" onClick={() => setShowColumnMenu((v) => !v)} aria-label="Show or hide columns" title="Columns" aria-expanded={showColumnMenu} aria-controls="fixed-asset-columns">
            <TableColumnsSplit size={16} aria-hidden="true" />
          </button>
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
                <td colSpan={ALL_COLUMNS.filter(colVisible).length + 1} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No fixed assets available.</td>
              </tr>
            </tbody>
          </table>
          {pagination}
        </div>
      </section>

      <Modal
        title="Add fixed asset"
        open={showAddDialog}
        onClose={() => setShowAddDialog(false)}
        footer={(
          <>
            <ActionButton type="button" icon={<ArrowLeft />} className="button-secondary" onClick={() => setShowAddDialog(false)}>Cancel</ActionButton>
            <ActionButton type="button" icon={<Save />} className="button-primary" disabled title="Saving is unavailable until fixed asset services are connected">Create unavailable</ActionButton>
          </>
        )}
      >
        <fieldset className="loan-application-fields">
                <legend>Asset details</legend>
                <label>Asset name *<input type="text" required placeholder="Enter asset name" /></label>
                <label>Asset / invoice number *<input type="text" required placeholder="FA-0001" /></label>
                <label htmlFor="asset-purchase-date">Asset purchase date *<DatePicker id="asset-purchase-date" required /></label>
                <label htmlFor="asset-entry-date">Asset entry date *<DatePicker id="asset-entry-date" required /></label>
                <label>Asset value *<input type="number" defaultValue="0" required placeholder="Enter asset value" /></label>
                <PopupSelect ariaLabel="Asset type" label="Asset type *" value="" options={[{ value: '', label: 'Asset type options unavailable' }]} onChange={() => undefined} floatingMenu disabled />
                <label>Asset status *<select required>
                  <option value="">Select asset status</option>
                  <option value="PURCHASED">Purchased Asset</option>
                  <option value="FIXED_GRANT">Fixed Grant Asset</option>
                </select></label>
                <label>Description<textarea></textarea></label>
                <label>Serial number<input type="text" /></label>
                <label htmlFor="asset-warranty-expiry">Warranty expiry<DatePicker id="asset-warranty-expiry" /></label>
                <PopupSelect ariaLabel="Creditor ledger" label="Creditor's ledger" value="" options={[{ value: '', label: 'Ledger options unavailable' }]} onChange={() => undefined} floatingMenu disabled />
                <label>Payment method
                  <select>
                    <option value="CASH">Cash</option>
                    <option value="JOURNAL">Journal</option>
                  </select>
                </label>
                <label>Increase in value<input type="number" defaultValue="0" /></label>
                <label htmlFor="asset-value-increase-date">Increase in value entry date<DatePicker id="asset-value-increase-date" /></label>
                <label>Depreciation method *<select required>
                  <option value="">Select depreciation method</option>
                  <option value="NONE">No depreciation</option>
                  <option value="STRAIGHT_LINE">Straight line</option>
                  <option value="DIMINISHING_BALANCE">Diminishing Balance</option>
                </select></label>
                <label>Averaging method *<select required>
                  <option value="">Select averaging method</option>
                  <option value="MONTHLY">Monthly</option>
                  <option value="YEARLY">Yearly</option>
                </select></label>
                <label>Effective life (years)<input type="number" defaultValue="0" /></label>
                <label>Depreciation during the year<input type="number" defaultValue="0" /></label>
                <label>Accumulated depreciation<input type="number" defaultValue="0" /></label>
                <label>Fair / book value<input type="number" defaultValue="0" /></label>
                <label>Supplier name<input type="text" /></label>
                <label>Supplier company<input type="text" /></label>
                <label>Supplier address<textarea></textarea></label>
        </fieldset>
      </Modal>

      <Modal
        title="Import fixed assets"
        open={showImportDialog}
        onClose={() => setShowImportDialog(false)}
        footer={(
          <>
            <ActionButton type="button" icon={<ArrowLeft />} className="button-secondary" onClick={() => setShowImportDialog(false)}>Close</ActionButton>
            <ActionButton type="button" icon={<Upload />} className="button-primary" disabled title="Import is unavailable until the fixed asset import service is connected">Import unavailable</ActionButton>
          </>
        )}
      >
            <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)', marginBottom: 'var(--space-3)' }}>
              Upload an Excel file with the following columns: ASSET NAME, ASSET ENTRY DATE, USEFUL ECONOMIC LIFE, ASSET / INVOICE NUMBER, ASSET VALUE, ASSET TYPE, DEPRECIATION DURING THE YEAR, ACCUMULATED DEPRECIATION, FAIR / BOOK VALUE, ASSET STATUS, SUPPLIER NAME, SUPPLIER COMPANY, SUPPLIER ADDRESS, ASSET PURCHASE DATE
            </p>
            <ActionButton type="button" icon={<Download />} className="button-secondary" onClick={() => {
                const headers = ['ASSET NAME', 'ASSET ENTRY DATE', 'USEFUL ECONOMIC LIFE', 'ASSET / INVOICE NUMBER', 'ASSET VALUE', 'ASSET TYPE', 'DEPRECIATION DURING THE YEAR', 'ACCUMULATED DEPRECIATION', 'FAIR / BOOK VALUE', 'ASSET STATUS', 'SUPPLIER NAME', 'SUPPLIER COMPANY', 'SUPPLIER ADDRESS', 'ASSET PURCHASE DATE'];
                const csv = headers.join(',') + '\n';
                const blob = new Blob([csv], { type: 'text/csv' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'fixed-asset-import-template.csv';
                a.click();
                URL.revokeObjectURL(url);
              }}>Download template</ActionButton>
      </Modal>
    </>
  );
}
