import { useState } from 'react';
import { TableColumnsSplit } from 'lucide-react';
import { PageTabs } from '../ui/PageTabs';
import '../accounts/loan-applications.css';

const loanProductColumns = ['Name', 'Interest Rate', 'Loan Amount', 'Tenure', 'Status', 'Actions'] as const;
const savingsProductColumns = ['Name', 'Interest Rate', 'Minimum Balance', 'Status', 'Actions'] as const;
const interestRateColumns = ['Name', 'Rate', 'Status', 'Actions'] as const;
const feeColumns = ['Name', 'Amount', 'Status', 'Actions'] as const;
const provisioningColumns = ['Name', 'Rate', 'Status', 'Actions'] as const;

export default function ProductsPage() {
  const [tab, setTab] = useState<'loan' | 'savings' | 'interest' | 'fees' | 'provisioning'>('loan');
  const [search, setSearch] = useState('');
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(new Set(loanProductColumns));

  function toggleColumn(column: string) {
    setVisibleColumns((prev) => {
      const next = new Set(prev);
      if (next.has(column)) next.delete(column); else next.add(column);
      return next;
    });
  }

  const colVisible = (name: string) => visibleColumns.has(name);

  const tabs = [
    { key: 'loan' as const, label: 'Loan Product' },
    { key: 'savings' as const, label: 'Savings Product' },
    { key: 'interest' as const, label: 'Interest Rate' },
    { key: 'fees' as const, label: 'Fee & Penalties' },
    { key: 'provisioning' as const, label: 'Loan Provisioning' },
  ];

  const columnsMap = {
    loan: loanProductColumns,
    savings: savingsProductColumns,
    interest: interestRateColumns,
    fees: feeColumns,
    provisioning: provisioningColumns,
  };

  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>Products</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label="Products">
        <div className="shell-panel-header">
          <h2 id="products-title">Product Setup</h2>
          <div className="panel-actions">
            {tab !== 'loan' && <button type="button" className="button-primary">Add new</button>}
            {tab === 'fees' && <button type="button" className="button-primary">Add Charge</button>}
          </div>
        </div>

        <PageTabs idPrefix="account-products" ariaLabel="Product sections" options={tabs.map((t) => ({ value: t.key, label: t.label }))} value={tab} onChange={(next) => { setTab(next); setVisibleColumns(new Set(columnsMap[next])); }} />

        <div id="account-products-panel" aria-labelledby={`account-products-tab-${tab}`} role="tabpanel">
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
            {columnsMap[tab].map((column) => (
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
                {columnsMap[tab].map((col) => (
                  colVisible(col) && <th key={col} scope="col">{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td colSpan={columnsMap[tab].length} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No data available.</td>
              </tr>
            </tbody>
          </table>
        </div>
        </div>
      </section>
    </>
  );
}
