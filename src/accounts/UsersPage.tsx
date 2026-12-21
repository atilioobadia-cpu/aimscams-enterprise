import { useState } from 'react';
import { Plus, RotateCcw } from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import { SearchInput } from '../ui/FilterBar';
import { FilterBar } from '../ui/FilterBar';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { usePagedRows } from '../ui/Pagination';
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
  const rows: readonly never[] = [];
  const { pagination } = usePagedRows(rows, 'Users', 'users');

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
        <FilterBar actions={<>
          <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={() => setSearch('')}>Clear filters</ActionButton>
          <button type="button" className="button-secondary" onClick={() => setShowColumnMenu((v) => !v)} aria-label="Show or hide columns" title="Columns">
            <TableColumnsSplit size={16} aria-hidden="true" />
          </button>
        </>}>
          <SearchInput label="Search users" value={search} onChange={setSearch} />
        </FilterBar>
        <ColumnVisibilityMenu open={showColumnMenu} id="users-columns">
          {ALL_COLUMNS.map((column) => (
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
                <th scope="col" className="ui-serial-number">S/N</th>
                {ALL_COLUMNS.map((col) => (
                  colVisible(col) && <th key={col} scope="col">{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <td colSpan={Math.max(1, ALL_COLUMNS.filter(colVisible).length + 1)} className="table-empty-row">No data available.</td>
              </tr>
            </tbody>
          </table>
          {rows.length > 0 && pagination}
        </div>
      </section>
    </>
  );
}
