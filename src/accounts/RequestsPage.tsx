import { useState } from 'react';
import { Info, Search, TableColumnsSplit, RotateCcw } from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import { PopupSelect } from '../ui/PopupSelect';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { usePagedRows } from '../ui/Pagination';
import '../accounts/loan-applications.css';
import './requests-page.css';

const ALL_COLUMNS = ['Request by User', 'Request Type', 'Amount', 'Current Assignee', 'Approved by', 'Request Status', 'Approval Date', 'Created Date', 'Actions'] as const;

export default function RequestsPage() {
  const [tab, setTab] = useState<'assigned' | 'active' | 'all'>('assigned');
  const [search, setSearch] = useState('');
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(new Set(ALL_COLUMNS));
  const [statusFilter, setStatusFilter] = useState('');
  const { pagination } = usePagedRows([], 'Requests', 'requests');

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
          <h1>Requests</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label="Requests">
        <div className="shell-panel-header">
          <h2 id="requests-title">Requests</h2>
        </div>

        <div className="requests-service-note" role="status">
          <Info size={18} aria-hidden="true" />
          <div>
            <strong>Request workflow is not connected</strong>
            <p>Request records, approval activity, and summary totals will appear here when the request service is available.</p>
          </div>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-3)', flexWrap: 'wrap', padding: '0 var(--space-4)' }}>
          {(['assigned', 'active', 'all'] as const).map((t) => (
            <button key={t} type="button" className={tab === t ? 'button-primary' : 'button-secondary'} onClick={() => { setTab(t); setShowColumnMenu(false); }}>
              {t === 'assigned' ? 'Assigned Requests' : t === 'active' ? 'Active Requests' : 'All Requests'}
            </button>
          ))}
        </div>

            <div className="clients-filters accounts-list-filters">
              <label className="clients-search accounts-search"><span className="visually-hidden">Search requests</span><span className="clients-search-field"><Search size={16} aria-hidden="true" /><input type="search" value={search} placeholder="Search requests" onChange={(event) => setSearch(event.target.value)} /></span></label>
              <PopupSelect ariaLabel="Request status filter" label="Status" value={statusFilter} options={[
                { value: '', label: 'All statuses' }, { value: 'PENDING', label: 'Pending' }, { value: 'APPROVED', label: 'Approved' }, { value: 'REJECTED', label: 'Rejected' }, { value: 'CANCELLED', label: 'Cancelled' },
              ]} onChange={setStatusFilter} floatingMenu />
              <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={() => { setSearch(''); setStatusFilter(''); }}>Clear filters</ActionButton>
              <button type="button" className="button-secondary accounts-columns-toggle" onClick={() => setShowColumnMenu((v) => !v)} aria-label="Show or hide columns" title="Columns" aria-expanded={showColumnMenu} aria-controls="request-columns">
                <TableColumnsSplit size={16} aria-hidden="true" />
              </button>
            </div>
            <ColumnVisibilityMenu open={showColumnMenu} id="request-columns">{ALL_COLUMNS.map((column) => <label key={column} className="clients-column-option"><input type="checkbox" checked={visibleColumns.has(column)} onChange={() => toggleColumn(column)} />{column}</label>)}</ColumnVisibilityMenu>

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
                    <td colSpan={ALL_COLUMNS.filter(colVisible).length + 1} style={{ textAlign: 'center', padding: 'var(--space-4)' }}>Request records will appear here when the workflow is connected.</td>
                  </tr>
                </tbody>
              </table>
              {pagination}
        </div>
      </section>

    </>
  );
}
