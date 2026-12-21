import { useState } from 'react';
import { Plus, RotateCcw, TableColumnsSplit } from 'lucide-react';
import '../accounts/loan-applications.css';
import { ActionButton } from '../ui/ActionButton';
import { FilterBar, SearchInput, SelectFilter } from '../ui/FilterBar';
import { usePagedRows } from '../ui/Pagination';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { EmptyState } from '../ui/States';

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
  const filteredBranches = branches.filter((branch) => {
    const term = search.trim().toLowerCase();
    return !term || Object.values(branch).some((value) => value.toLowerCase().includes(term));
  });
  const { visibleRows, pagination } = usePagedRows(filteredBranches, 'Branches', 'branches');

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
            <ActionButton type="button" icon={<Plus size={16} />} className="button-primary">New Branch</ActionButton>
          </div>
        </div>
        <FilterBar>
          <SearchInput label="Search branches" value={search} onChange={setSearch} placeholder="Search branches" />
          <SelectFilter label="Branch filters" value="" onChange={() => undefined} options={[{ value: '', label: 'Add Filters' }]} />
          <ActionButton type="button" icon={<RotateCcw size={16} />} className="button-secondary" onClick={() => setSearch('')}>Clear filters</ActionButton>
          <ActionButton type="button" icon={<TableColumnsSplit size={16} />} className="button-secondary" onClick={() => setShowColumnMenu((v) => !v)} aria-label="Show or hide columns" title="Columns">Columns</ActionButton>
        </FilterBar>
        <ColumnVisibilityMenu open={showColumnMenu} id="branches-columns">
            {ALL_COLUMNS.map((column) => (
              <label key={column} className="clients-column-option">
                <input type="checkbox" checked={visibleColumns.has(column)} onChange={() => toggleColumn(column)} />
                {column}
              </label>
            ))}
        </ColumnVisibilityMenu>
        <div className="table-scroll">
          <table className="loan-applications-table">
            <thead>
              <tr>
                {ALL_COLUMNS.map((col) => (
                  colVisible(col) && <th key={col} scope="col">{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((branch) => (
                <tr key={branch.name}>
                  {colVisible('Branch Name') && <td>{branch.name}</td>}
                  {colVisible('Status') && <td>{branch.status}</td>}
                  {colVisible('Branch Code') && <td>{branch.code}</td>}
                  {colVisible('Address') && <td>{branch.address}</td>}
                  {colVisible('Region') && <td>{branch.region}</td>}
                  {colVisible('District') && <td>{branch.district}</td>}
                  {colVisible('Ward') && <td>{branch.ward}</td>}
                  {colVisible('Actions') && <td><button type="button" className="button-secondary">Edit</button> <button type="button" className="button-secondary">Delete</button></td>}
                </tr>
              ))}
            </tbody>
          </table>
          {filteredBranches.length === 0 && <EmptyState title="No branches found." description="Try a different search term." />}
          {filteredBranches.length > 0 && pagination}
        </div>
      </section>
    </>
  );
}
