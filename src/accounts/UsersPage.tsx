import { useState } from 'react';
import { Plus } from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import { TableColumnsSplit } from 'lucide-react';
import '../accounts/loan-applications.css';

const ALL_COLUMNS = ['Email Address', 'Full Name', 'Phone Number', 'Status', 'Role Name', 'Actions'] as const;

export default function UsersPage() {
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
          <h1>Users</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label="Users">
        <div className="shell-panel-header">
          <h2 id="users-title">User Management</h2>
          <div className="panel-actions">
            <ActionButton type="button" icon={<Plus />} className="button-primary">New User</ActionButton>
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
              <tr>
                <td colSpan={ALL_COLUMNS.length + 1} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>No data available</td>
              </tr>
            </tbody>
          </table>
          <nav className="grid-footer ui-pagination" aria-label="Users pages">
            <div className="ui-page-size">
              <span role="status">0 of 0 entries</span>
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
