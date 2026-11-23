import { useState } from 'react';
import { TableColumnsSplit } from 'lucide-react';
import '../accounts/loan-applications.css';

const assetTypeColumns = ['Name', 'Ledger', 'Actions'] as const;
const assetAllocationColumns = ['External Asset ID', 'Name', 'Asset Type', 'Asset Status', 'Serial Number', 'Supplier Name', 'Supplier Address', 'Supplier Company', 'Entry Date', 'Department', 'User', 'Actions'] as const;

const ledgerOptions = [
  '[3401] Education Fund',
  '[3401] Bad And Doubtful Debts Provision',
  '[3402] Statutory Reserve Funds',
  '[3403] Share Transfer Fund',
  '[3404] Share Capital',
  '[3405] Retained Earning',
  '[3406] Grants',
  '[3407] Insurance Fund',
  '[3408] Revaluation Reserves',
  '[5401] Current year depreciation',
];

export default function AssetTypesPage() {
  const [tab, setTab] = useState<'type' | 'allocation'>('type');
  const [search, setSearch] = useState('');
  const [showAssetTypeDialog, setShowAssetTypeDialog] = useState(false);
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleTypeColumns, setVisibleTypeColumns] = useState<Set<string>>(new Set(assetTypeColumns));
  const [visibleAllocationColumns, setVisibleAllocationColumns] = useState<Set<string>>(new Set(assetAllocationColumns));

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
      </div>
      <section className="shell-panel" aria-label="Asset types">
        <div className="shell-panel-header">
          <h2 id="asset-types-title">Assets</h2>
          <div className="panel-actions">
            <button type="button" className="button-primary" onClick={() => setShowAssetTypeDialog(true)}>Add Asset Type</button>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-3)', flexWrap: 'wrap', padding: 'var(--space-3) var(--space-4)' }}>
          {(['type', 'allocation'] as const).map((t) => (
            <button key={t} type="button" className={tab === t ? 'button-primary' : 'button-secondary'} onClick={() => setTab(t)}>
              {t === 'type' ? 'Asset Type' : 'Asset Allocation'}
            </button>
          ))}
        </div>

        {tab === 'type' && (
          <>
            <div className="clients-filters" style={{ marginBottom: 'var(--space-3)' }}>
              <label>Search loaded asset types
                <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); }} />
              </label>
              <button type="button" onClick={() => { setSearch(''); }}>Clear filters</button>
              <button type="button" className="button-secondary" onClick={() => setShowColumnMenu((v) => !v)} aria-label="Show or hide columns" title="Columns">
                <TableColumnsSplit size={16} aria-hidden="true" />
              </button>
            </div>
            {showColumnMenu && (
              <div className="clients-column-menu">
                {assetTypeColumns.map((column) => (
                  <label key={column} className="clients-column-option">
                    <input type="checkbox" checked={visibleTypeColumns.has(column)} onChange={() => toggleTypeColumn(column)} />
                    {column}
                  </label>
                ))}
              </div>
            )}
            <div className="loan-applications-table-wrap">
              <table className="loan-applications-table">
                <thead>
                  <tr>
                    {assetTypeColumns.map((col) => (
                      typeColVisible(col) && <th key={col} scope="col">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan={assetTypeColumns.length} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No data available</td>
                  </tr>
                </tbody>
              </table>
              <nav className="grid-footer ui-pagination" aria-label="Asset types pages">
                <div className="ui-page-size">
                  <span role="status">0 of 0 asset types</span>
                </div>
                <div className="ui-pagination-controls">
                  <button type="button" aria-label="Previous page" disabled>Previous</button>
                  <span>Page 1 of 1</span>
                  <button type="button" aria-label="Next page" disabled>Next</button>
                </div>
              </nav>
            </div>
          </>
        )}

        {tab === 'allocation' && (
          <>
            <div className="clients-filters" style={{ marginBottom: 'var(--space-3)' }}>
              <label>Search loaded allocations
                <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); }} />
              </label>
              <label>Filter by name
                <input type="search" />
              </label>
              <label>Filter by asset type
                <select><option value="">All types</option></select>
              </label>
              <button type="button" onClick={() => { setSearch(''); }}>Clear filters</button>
              <button type="button" className="button-secondary" onClick={() => setShowColumnMenu((v) => !v)} aria-label="Show or hide columns" title="Columns">
                <TableColumnsSplit size={16} aria-hidden="true" />
              </button>
            </div>
            {showColumnMenu && (
              <div className="clients-column-menu">
                {assetAllocationColumns.map((column) => (
                  <label key={column} className="clients-column-option">
                    <input type="checkbox" checked={visibleAllocationColumns.has(column)} onChange={() => toggleAllocationColumn(column)} />
                    {column}
                  </label>
                ))}
              </div>
            )}
            <div className="loan-applications-table-wrap">
              <table className="loan-applications-table">
                <thead>
                  <tr>
                    {assetAllocationColumns.map((col) => (
                      allocColVisible(col) && <th key={col} scope="col">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan={assetAllocationColumns.length} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No data available</td>
                  </tr>
                </tbody>
              </table>
              <nav className="grid-footer ui-pagination" aria-label="Asset allocations pages">
                <div className="ui-page-size">
                  <span role="status">0 of 0 allocations</span>
                </div>
                <div className="ui-pagination-controls">
                  <button type="button" aria-label="Previous page" disabled>Previous</button>
                  <span>Page 1 of 1</span>
                  <button type="button" aria-label="Next page" disabled>Next</button>
                </div>
              </nav>
            </div>
          </>
        )}
      </section>

      {showAssetTypeDialog && (
        <dialog className="loan-application-dialog" open>
          <div className="loan-application-header">
            <h2>Details</h2>
            <button type="button" className="loan-application-close" onClick={() => setShowAssetTypeDialog(false)} aria-label="Close" title="Close">&times;</button>
          </div>
          <div className="loan-application-body">
            <form>
              <fieldset className="loan-application-fields">
                <legend>Asset type details</legend>
                <label>Asset name *<input type="text" required placeholder="Enter asset type name" /></label>
                <label>Residual value<input type="number" defaultValue="0" /></label>
                <label>Rate (%) *<input type="number" min="0" max="100" defaultValue="0" required placeholder="Enter rate percentage (0 to 100)" /></label>
                <label>Ledger *<select required>
                  <option value="">Select ledger</option>
                  {ledgerOptions.map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                </select></label>
                <label>Depreciation ledger *<select required>
                  <option value="[5401] Current year depreciation" selected>[5401] Current year depreciation</option>
                </select></label>
              </fieldset>
              <div className="loan-application-actions">
                <button type="button" className="button-primary" disabled>Create unavailable</button>
              </div>
            </form>
          </div>
        </dialog>
      )}
    </>
  );
}