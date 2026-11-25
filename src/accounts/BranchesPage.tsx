import { useState } from 'react';
import { Plus } from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import { TableColumnsSplit } from 'lucide-react';
import { RowActionsMenu } from '../ui/RowActionsMenu';
import '../accounts/loan-applications.css';

const ALL_COLUMNS = ['Branch Name', 'Status', 'Branch Code', 'Address', 'Region', 'District', 'Ward', 'Actions'] as const;

const branches = [
  { name: 'MFSL MWANZA', status: 'Active', code: 'N/A', address: 'N/A', region: 'Mwanza', district: 'NYAMAGANA', ward: 'N/A' },
  { name: 'MFSL ARUSHA', status: 'Active', code: 'N/A', address: 'N/A', region: 'Arusha', district: 'ARUSHA CBD', ward: 'KALOLENI' },
  { name: 'Main Branch (default)', status: 'Active', code: 'N/A', address: 'N/A', region: 'Dar es Salaam', district: 'ILALA', ward: 'N/A' },
];

export default function BranchesPage() {
  const [search, setSearch] = useState('');
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(new Set(ALL_COLUMNS));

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
          <h1>Branches</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label="Branches">
        <div className="shell-panel-header">
          <h2 id="branches-title">Branches</h2>
          <div className="panel-actions">
            <ActionButton type="button" icon={<Plus />} className="button-primary">New Branch</ActionButton>
          </div>
        </div>
        <div className="clients-filters" style={{ marginBottom: 'var(--space-3)' }}>
          <label>Search
            <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); }} />
          </label>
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
              {branches.map((branch, index) => (
                <tr key={branch.name}>
                  <td className="ui-serial-number">{index + 1}</td>
                  {colVisible('Branch Name') && <td>{branch.name}</td>}
                  {colVisible('Status') && <td>{branch.status}</td>}
                  {colVisible('Branch Code') && <td>{branch.code}</td>}
                  {colVisible('Address') && <td>{branch.address}</td>}
                  {colVisible('Region') && <td>{branch.region}</td>}
                  {colVisible('District') && <td>{branch.district}</td>}
                  {colVisible('Ward') && <td>{branch.ward}</td>}
                  {colVisible('Actions') && <td><RowActionsMenu ariaLabel="Branch actions" items={[{ ariaLabel: 'Edit branch', label: 'Edit', onSelect: () => {} }, { ariaLabel: 'Delete branch', label: 'Delete', onSelect: () => {}, danger: true }]} /></td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
