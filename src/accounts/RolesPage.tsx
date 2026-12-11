import { useState } from 'react';
import { Plus } from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import { TableColumnsSplit } from 'lucide-react';
import '../accounts/loan-applications.css';

const ALL_COLUMNS = ['Role Name', 'Display Name', 'Actions'] as const;

const roles = [
  { name: 'Accountant', displayName: 'Accountant' },
  { name: 'Admin', displayName: 'Admin' },
  { name: 'Auditor', displayName: 'Auditor' },
  { name: 'Board Member', displayName: 'Board Member' },
  { name: 'Board Member Representative', displayName: 'Board Member Representative' },
  { name: 'Branch Manager', displayName: 'Branch Manager' },
  { name: 'CEO', displayName: 'CEO' },
  { name: 'Client', displayName: 'Client' },
  { name: 'Client Manager', displayName: 'Client Manager' },
  { name: 'Credit Committee', displayName: 'Credit Committee' },
  { name: 'Credit Officer', displayName: 'Credit Officer' },
  { name: 'Director', displayName: 'Director' },
  { name: 'General Manager', displayName: 'General Manager' },
  { name: 'Loan Officer', displayName: 'Loan Officer' },
  { name: 'Managing Director', displayName: 'Managing Director' },
  { name: 'Support', displayName: 'Support' },
  { name: 'Teller', displayName: 'Teller' },
];

export default function RolesPage() {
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
          <h1>Roles</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label="Roles">
        <div className="shell-panel-header">
          <h2 id="roles-title">Role Management</h2>
          <div className="panel-actions">
            <ActionButton type="button" icon={<Plus />} className="button-primary">New Role</ActionButton>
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
              {roles.map((role, index) => (
                <tr key={role.name}>
                  <td className="ui-serial-number">{index + 1}</td>
                  {colVisible('Role Name') && <td>{role.name}</td>}
                  {colVisible('Display Name') && <td>{role.displayName}</td>}
                  {colVisible('Actions') && <td><button type="button" className="button-secondary">Edit</button></td>}
                </tr>
              ))}
            </tbody>
          </table>
          <nav className="grid-footer ui-pagination" aria-label="Roles pages">
            <div className="ui-page-size">
              <span role="status">Showing 1 to 17 of 17 entries</span>
            </div>
            <div className="ui-pagination-controls">
              <button type="button" aria-label="Previous page" disabled>Previous</button>
              <span>Page 1 of 1</span>
              <button type="button" aria-label="Next page" disabled>Next</button>
            </div>
          </nav>
        </div>
      </section>
    </>
  );
}
