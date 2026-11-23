import { useState } from 'react';
import { TableColumnsSplit } from 'lucide-react';
import '../accounts/loan-applications.css';

const ALL_COLUMNS = ['Id', 'File', 'Batch Reference Id', 'Date', 'Status', 'Total Records', 'Uploaded Records', 'Uploaded By', 'Actions'] as const;

export default function TransactionImportPage() {
  const [search, setSearch] = useState('');
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(new Set(ALL_COLUMNS));
  const [showStatusDialog, setShowStatusDialog] = useState(false);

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
          <h1>Transaction import</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label="Transaction import">
        <div className="shell-panel-header">
          <h2 id="transaction-import-title">Transaction Import</h2>
          <div className="panel-actions">
            <button type="button" className="button-primary">Upload Transaction</button>
            <button type="button" className="button-secondary">Transaction Template</button>
          </div>
        </div>
        <div className="clients-filters" style={{ marginBottom: 'var(--space-3)' }}>
          <label>Search
            <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); }} />
          </label>
          <button type="button" className="button-secondary" onClick={() => setShowStatusDialog(true)}>Status</button>
          <select defaultValue="Add Filters">
            <option value="Add Filters">Add Filters</option>
          </select>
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
        </div>
      </section>

      {showStatusDialog && (
        <dialog className="loan-application-dialog" open>
          <div className="loan-application-header">
            <h2>Status</h2>
            <button type="button" className="loan-application-close" onClick={() => setShowStatusDialog(false)} aria-label="Close" title="Close">&times;</button>
          </div>
          <div className="loan-application-body">
            <form>
              <fieldset className="loan-application-fields">
                <legend>Status filter</legend>
                <label>Condition
                  <select><option value="Is">Is</option></select>
                </label>
                <label>Value
                  <select><option value="">Select status</option></select>
                </label>
              </fieldset>
              <div className="loan-application-actions">
                <button type="button" className="button-secondary" disabled>Clear</button>
                <button type="button" className="button-primary" disabled>Apply</button>
              </div>
            </form>
          </div>
        </dialog>
      )}
    </>
  );
}