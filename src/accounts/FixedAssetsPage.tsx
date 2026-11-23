import { useState } from 'react';
import { Plus, TableColumnsSplit } from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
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
            <ActionButton type="button" icon={<Plus />} className="button-primary" onClick={() => setShowAddDialog(true)}>Fixed Asset</ActionButton>
            <button type="button" className="button-secondary" onClick={() => setShowImportDialog(true)}>Import</button>
          </div>
        </div>
        <div className="clients-filters" style={{ marginBottom: 'var(--space-3)' }}>
          <label>Search loaded assets
            <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); }} />
          </label>
          <button type="button" onClick={() => { setSearch(''); }}>Clear filters</button>
          <button type="button" className="button-secondary" onClick={() => setShowColumnMenu((v) => !v)} aria-label="Show or hide columns" title="Columns">
            <TableColumnsSplit size={16} aria-hidden="true" />
          </button>
        </div>
        {showColumnMenu && (
          <div className="clients-column-menu">
            {ALL_COLUMNS.map((column) => (
              <label key={column} className="clients-column-option">
                <input type="checkbox" checked={visibleColumns.has(column)} onChange={() => toggleColumn(column)} />
                {column}
              </label>
            ))}
          </div>
        )}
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
                <td colSpan={ALL_COLUMNS.length + 1} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No data available</td>
              </tr>
            </tbody>
          </table>
          <nav className="grid-footer ui-pagination" aria-label="Fixed assets pages">
            <div className="ui-page-size">
              <span role="status">0 of 0 fixed assets</span>
            </div>
            <div className="ui-pagination-controls">
              <button type="button" aria-label="Previous page" disabled>Previous</button>
              <span>Page 1 of 1</span>
              <button type="button" aria-label="Next page" disabled>Next</button>
            </div>
          </nav>
        </div>
      </section>

      {showAddDialog && (
        <dialog className="loan-application-dialog" open>
          <div className="loan-application-header">
            <h2>Details</h2>
            <button type="button" className="loan-application-close" onClick={() => setShowAddDialog(false)} aria-label="Close" title="Close">&times;</button>
          </div>
          <div className="loan-application-body">
            <form>
              <fieldset className="loan-application-fields">
                <legend>Asset details</legend>
                <label>Asset name *<input type="text" required placeholder="Enter asset name" /></label>
                <label>Asset / invoice number *<input type="text" required placeholder="FA-0001" /></label>
                <label htmlFor="asset-purchase-date">Asset purchase date *<DatePicker id="asset-purchase-date" required /></label>
                <label htmlFor="asset-entry-date">Asset entry date *<DatePicker id="asset-entry-date" required /></label>
                <label>Asset value *<input type="number" defaultValue="0" required placeholder="Enter asset value" /></label>
                <label>Asset type *<select required>
                  <option value="">Select asset type</option>
                </select></label>
                <label>Asset status *<select required>
                  <option value="">Select asset status</option>
                  <option value="PURCHASED">Purchased Asset</option>
                  <option value="FIXED_GRANT">Fixed Grant Asset</option>
                </select></label>
                <label>Description<textarea></textarea></label>
                <label>Serial number<input type="text" /></label>
                <label htmlFor="asset-warranty-expiry">Warranty expiry<DatePicker id="asset-warranty-expiry" /></label>
                <label>Creditor's ledger<select>
                  <option value="">Select creditor ledger</option>
                </select></label>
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
              <div className="loan-application-actions">
                <button type="button" className="button-primary" disabled>Create unavailable</button>
              </div>
            </form>
          </div>
        </dialog>
      )}

      {showImportDialog && (
        <dialog className="loan-application-dialog" open>
          <div className="loan-application-header">
            <h2>Import fixed assets</h2>
            <button type="button" className="loan-application-close" onClick={() => setShowImportDialog(false)} aria-label="Close" title="Close">&times;</button>
          </div>
          <div className="loan-application-body">
            <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)', marginBottom: 'var(--space-3)' }}>
              Upload an Excel file with the following columns: ASSET NAME, ASSET ENTRY DATE, USEFUL ECONOMIC LIFE, ASSET / INVOICE NUMBER, ASSET VALUE, ASSET TYPE, DEPRECIATION DURING THE YEAR, ACCUMULATED DEPRECIATION, FAIR / BOOK VALUE, ASSET STATUS, SUPPLIER NAME, SUPPLIER COMPANY, SUPPLIER ADDRESS, ASSET PURCHASE DATE
            </p>
            <div className="loan-application-actions">
              <button type="button" className="button-secondary" onClick={() => {
                const headers = ['ASSET NAME', 'ASSET ENTRY DATE', 'USEFUL ECONOMIC LIFE', 'ASSET / INVOICE NUMBER', 'ASSET VALUE', 'ASSET TYPE', 'DEPRECIATION DURING THE YEAR', 'ACCUMULATED DEPRECIATION', 'FAIR / BOOK VALUE', 'ASSET STATUS', 'SUPPLIER NAME', 'SUPPLIER COMPANY', 'SUPPLIER ADDRESS', 'ASSET PURCHASE DATE'];
                const csv = headers.join(',') + '\n';
                const blob = new Blob([csv], { type: 'text/csv' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'fixed-asset-import-template.csv';
                a.click();
                URL.revokeObjectURL(url);
              }}>Download template</button>
              <button type="button" className="button-primary" disabled>Import</button>
            </div>
          </div>
        </dialog>
      )}
    </>
  );
}
