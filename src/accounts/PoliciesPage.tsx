import { useState } from 'react';
import { TableColumnsSplit } from 'lucide-react';
import '../accounts/loan-applications.css';

const creditProductColumns = ['Name', 'Loan Product', 'Status', 'Actions'] as const;

export default function PoliciesPage() {
  const [tab, setTab] = useState<'membership' | 'creditproduct' | 'holidays'>('creditproduct');
  const [search, setSearch] = useState('');
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(new Set(creditProductColumns));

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
          <h1>Policies</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label="Policies">
        <div className="shell-panel-header">
          <h2 id="policies-title">Policies</h2>
          <div className="panel-actions">
            <button type="button" className="button-primary">Add New</button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-3)', flexWrap: 'wrap', padding: '0 var(--space-4)' }}>
          {(['membership', 'creditproduct', 'holidays'] as const).map((t) => (
            <button key={t} type="button" className={tab === t ? 'button-primary' : 'button-secondary'} onClick={() => setTab(t)}>
              {t === 'membership' ? 'Membership Policy' : t === 'creditproduct' ? 'Credit Product Policy' : 'Holidays'}
            </button>
          ))}
        </div>

        {tab === 'creditproduct' && (
          <>
            <div className="clients-filters" style={{ marginBottom: 'var(--space-3)' }}>
              <label>Search
                <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); }} />
              </label>
              <button type="button" onClick={() => { setSearch(''); }}>Clear filters</button>
              <button type="button" className="button-secondary" onClick={() => setShowColumnMenu((v) => !v)} aria-label="Show or hide columns" title="Columns">
                <TableColumnsSplit size={16} aria-hidden="true" />
              </button>
            </div>
            {showColumnMenu && (
              <div className="clients-column-menu">
                {creditProductColumns.map((column) => (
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
                    {creditProductColumns.map((col) => (
                      colVisible(col) && <th key={col} scope="col">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan={creditProductColumns.length} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No data available</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </>
        )}

        {tab === 'membership' && (
          <div style={{ padding: 'var(--space-4)', textAlign: 'center', color: 'var(--color-text-muted)' }}>No data available</div>
        )}

        {tab === 'holidays' && (
          <div style={{ padding: 'var(--space-4)', textAlign: 'center', color: 'var(--color-text-muted)' }}>No data available</div>
        )}
      </section>
    </>
  );
}