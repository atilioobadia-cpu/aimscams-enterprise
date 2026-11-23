import { useState } from 'react';
import { TableColumnsSplit } from 'lucide-react';
import '../accounts/loan-applications.css';

const ALL_COLUMNS = ['Rule', 'Name', 'Product/Charge Name', 'Source Product', 'Trigger Events', 'Priority', 'Requires Consent', 'Overridable', 'Status', 'Actions'] as const;

export default function AutoDebitPage() {
  const [search, setSearch] = useState('');
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(new Set(ALL_COLUMNS));
  const [showRuleDialog, setShowRuleDialog] = useState(false);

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
          <h1>Auto debit</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label="Auto debit">
        <div className="shell-panel-header">
          <h2 id="auto-debit-title">Auto Debit Rules</h2>
        </div>
        <div className="clients-filters" style={{ marginBottom: 'var(--space-3)' }}>
          <label>Search
            <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); }} />
          </label>
          <button type="button" className="button-secondary" onClick={() => setShowRuleDialog(true)}>Filter by Rule</button>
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

      {showRuleDialog && (
        <dialog className="loan-application-dialog" open>
          <div className="loan-application-header">
            <h2>Filter by Rule</h2>
            <button type="button" className="loan-application-close" onClick={() => setShowRuleDialog(false)} aria-label="Close" title="Close">&times;</button>
          </div>
          <div className="loan-application-body">
            <form>
              <fieldset className="loan-application-fields">
                <legend>Rule filter</legend>
                <label>Condition
                  <select><option value="Is">Is</option></select>
                </label>
                <label>Value
                  <select><option value="">Select rule</option></select>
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