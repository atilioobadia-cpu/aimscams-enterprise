import { useState } from 'react';
import { TableColumnsSplit } from 'lucide-react';
import { PageTabs } from '../ui/PageTabs';
import { ActionButton } from '../ui/ActionButton';
import { FilterBar, SearchInput } from '../ui/FilterBar';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import '../accounts/loan-applications.css';

const financialYearColumns = ['Label', 'Financial Year Start', 'Financial Year End', 'Status', 'Actions'] as const;
const categoriesColumns = ['Name', 'Status', 'Actions'] as const;
const cashBankColumns = ['Name', 'Account', 'Status', 'Actions'] as const;
const taxRateColumns = ['Name', 'Rate', 'Status', 'Actions'] as const;

export default function AccountingSettingsPage() {
  const [tab, setTab] = useState<'interbranch' | 'financialyear' | 'general' | 'categories' | 'cashbank' | 'taxrates'>('interbranch');
  const [search, setSearch] = useState('');
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(new Set(financialYearColumns));

  function toggleColumn(column: string) {
    setVisibleColumns((prev) => {
      const next = new Set(prev);
      if (next.has(column)) next.delete(column); else next.add(column);
      return next;
    });
  }

  const colVisible = (name: string) => visibleColumns.has(name);

  const tabs = [
    { key: 'interbranch' as const, label: 'Inter Branch Setting' },
    { key: 'financialyear' as const, label: 'Financial Year' },
    { key: 'general' as const, label: 'General settings' },
    { key: 'categories' as const, label: 'Manage categories' },
    { key: 'cashbank' as const, label: 'Cash/Bank Accounts' },
    { key: 'taxrates' as const, label: 'Tax Rates' },
  ];

  const columnsMap: Record<string, readonly string[]> = {
    financialyear: financialYearColumns,
    categories: categoriesColumns,
    cashbank: cashBankColumns,
    taxrates: taxRateColumns,
  };

  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>Accounting</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label="Accounting">
        <div className="shell-panel-header">
          <h2 id="accounting-settings-title">Accounting</h2>
        </div>

        <PageTabs idPrefix="accounting-workspace" ariaLabel="Accounting sections" options={tabs.map((t) => ({ value: t.key, label: t.label }))} value={tab} onChange={(next) => { setTab(next); setShowColumnMenu(false); if (columnsMap[next]) setVisibleColumns(new Set(columnsMap[next])); }} />

        <div id="accounting-workspace-panel" aria-labelledby={`accounting-workspace-tab-${tab}`} role="tabpanel">
        {tab === 'interbranch' && (
          <div style={{ padding: 'var(--space-4)' }}>
            <h3 style={{ fontSize: 'var(--font-size-base)', fontWeight: 600, marginBottom: 'var(--space-2)' }}>Inter Branch Setting</h3>
            <div style={{ marginBottom: 'var(--space-3)' }}>
              <label>Inter-BranchLedgerCode
                <select><option value="">Select Inter-BranchLedgerCode</option></select>
              </label>
            </div>
            <div className="loan-application-actions">
              <button type="button" className="button-secondary">Reset</button>
              <button type="button" className="button-primary" disabled>Save</button>
            </div>
          </div>
        )}

        {(tab === 'financialyear' || tab === 'categories' || tab === 'cashbank' || tab === 'taxrates') && (
          <>
            <FilterBar actions={<>
              <ActionButton type="button" icon={<span aria-hidden="true">↺</span>} className="button-secondary" onClick={() => setSearch('')}>Clear filters</ActionButton>
              <button type="button" className="button-secondary" onClick={() => setShowColumnMenu((v) => !v)} aria-label="Show or hide columns" title="Columns" aria-expanded={showColumnMenu} aria-controls="accounting-settings-columns">
                <TableColumnsSplit size={16} aria-hidden="true" />
              </button>
            </>}>
              <SearchInput label="Search accounting settings" value={search} onChange={setSearch} />
            </FilterBar>
            <ColumnVisibilityMenu open={showColumnMenu} id="accounting-settings-columns">
                {columnsMap[tab].map((column) => (
                  <label key={column} className="clients-column-option">
                    <input type="checkbox" checked={visibleColumns.has(column)} onChange={() => toggleColumn(column)} />
                    {column}
                  </label>
                ))}
            </ColumnVisibilityMenu>
            <div className="loan-applications-table-wrap table-scroll">
              <table className="loan-applications-table">
                <thead>
                  <tr>
                    {(columnsMap[tab] || []).map((col) => (
                      colVisible(col) && <th key={col} scope="col">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colSpan={Math.max(1, (columnsMap[tab] || []).filter(colVisible).length)} className="table-empty-row">No data available.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </>
        )}

        {tab === 'general' && (
          <div style={{ padding: 'var(--space-4)', textAlign: 'center', color: 'var(--color-text-muted)' }}>No data available</div>
        )}
        </div>
      </section>
    </>
  );
}
