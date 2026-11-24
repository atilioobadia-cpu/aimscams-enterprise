import { useCallback, useEffect, useRef, useState } from 'react';
import { Building2, Plus, RotateCcw, Search, TableColumnsSplit, Trash2, X } from 'lucide-react';
import { isApiError } from '../api/client';
import { csrfHeaders } from '../api/csrf';
import { Link, useRouter } from '../routing/router';
import { useAuth } from '../session/AuthProvider';
import { DataGrid, type Column } from '../ui/DataGrid';
import { usePagedRows } from '../ui/Pagination';
import { PageHeader } from '../ui/PageHeader';
import { RowActionsMenu } from '../ui/RowActionsMenu';
import { ActionButton } from '../ui/ActionButton';
import { PopupSelect } from '../ui/PopupSelect';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { listBranches, type Branch } from './branches';
import { Modal } from '../ui/Modal';
import { useToast } from '../ui/Toast';
import './branches.css';

type BranchStatusFilter = '' | 'open' | 'closed';

const statusOptions = [
  { value: '', label: 'All statuses' },
  { value: 'open', label: 'Open' },
  { value: 'closed', label: 'Closed' },
] as const;

export default function BranchListPage() {
  const { navigate } = useRouter();
  const { show } = useToast();
  const { can } = useAuth();
  const canCreate = can('settings.branch.create');
  const canEdit = can('settings.branch.edit');
  const canDelete = can('settings.branch.delete');

  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<BranchStatusFilter>('');
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [viewingBranch, setViewingBranch] = useState<Branch | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Branch | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(() => new Set(['name', 'code', 'address', 'region', 'district', 'ward', 'actions']));
  const controllerRef = useRef<AbortController | null>(null);
  const timerRef = useRef<number | null>(null);

  const loadBranches = useCallback(async (term: string) => {
    controllerRef.current?.abort();
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    const controller = new AbortController();
    controllerRef.current = controller;

    timerRef.current = window.setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const list = await listBranches(term, controller.signal);
        if (controller.signal.aborted) return;
        setBranches(list);
        setForbidden(false);
      } catch (failure) {
        if (controller.signal.aborted) return;
        if (isApiError(failure) && failure.status === 403) {
          setForbidden(true);
        } else {
          setError(isApiError(failure) ? failure.message : 'Could not load branches.');
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, term ? 250 : 0);
  }, []);

  useEffect(() => {
    void loadBranches(search);
    return () => {
      controllerRef.current?.abort();
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [search, loadBranches]);

  const filtered = branches.filter((branch) => {
    if (status === 'open') return branch.isActive;
    if (status === 'closed') return !branch.isActive;
    return true;
  });
  const hasFilters = Boolean(search.trim() || status);
  const { page, pageSize, visibleRows, pagination, setPage } = usePagedRows(filtered, 'Branches', 'branches');

  async function confirmDeleteBranch() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const response = await fetch('/api/settings/branches/' + encodeURIComponent(pendingDelete.id), {
        method: 'DELETE',
        credentials: 'include',
        headers: await csrfHeaders(),
      });
      if (!response.ok) {
        const errorBody = await response.json().catch(() => ({}));
        throw new Error(errorBody?.error || 'Could not delete this branch.');
      }
      show('Branch deleted.', 'success');
      setPendingDelete(null);
      void loadBranches(search);
    } catch (failure) {
      show(failure instanceof Error ? failure.message : 'Could not delete this branch.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  function clearFilters() {
    setSearch('');
    setStatus('');
    setPage(1);
  }

  const columns: Column<Branch>[] = [
    {
      key: 'name',
      header: 'Branch name',
      width: '22%',
      render: (branch) => (
        <span className="branch-name-cell">
          <button type='button' className='branch-detail-link' onClick={() => setViewingBranch(branch)}>{branch.name}</button>
          {branch.isDefault && <span className="branch-default-badge">(default)</span>}
        </span>
      ),
    },
    { key: 'code', header: 'Branch code', width: '12%', render: (branch) => branch.code || 'N/A' },
    { key: 'address', header: 'Address', width: '20%', render: (branch) => branch.address || 'N/A' },
    { key: 'region', header: 'Region', render: (branch) => branch.regionName || 'N/A' },
    { key: 'district', header: 'District', render: (branch) => branch.districtName || 'N/A' },
    { key: 'ward', header: 'Ward', render: (branch) => branch.wardName || 'N/A' },
    ...(canEdit || canDelete ? [{
      key: 'actions',
      header: 'Actions',
      render: (branch: Branch) => (
        <span className="resource-row-actions">
          <RowActionsMenu
            ariaLabel={`Actions for branch ${branch.name}`}
            items={[...(canEdit ? [{
              ariaLabel: `Edit ${branch.name}`,
              label: 'Edit',
              onSelect: () => navigate(`/settings/branch/edit/${encodeURIComponent(branch.id)}`),
            }] : []), ...(canDelete && !branch.isDefault ? [{
              ariaLabel: 'Delete branch ' + branch.name,
              label: 'Delete',
              onSelect: () => setPendingDelete(branch),
            }] : [])]}
          />
        </span>
      ),
    }] : []),
  ];
  const displayedColumns = columns.filter((column) => visibleColumns.has(String(column.key)));

  return (
    <>
      <PageHeader
        title="Branches"
        trail={[{ label: 'Settings' }, { label: 'Branches' }]}
        actions={canCreate ? (
          <Link className="button-secondary" to="/settings/branch/add">
            <Plus size={14} aria-hidden="true" />
            New branch
          </Link>
        ) : undefined}
      />

      <section className="shell-panel branches-panel" aria-label="Branch register">
        <div className="clients-filters accounts-list-filters branch-list-filters">
          <label className="clients-search accounts-search"><span className="visually-hidden">Search branches</span><span className="clients-search-field"><Search size={16} aria-hidden="true" /><input type="search" value={search} placeholder="Search branches" onChange={(event) => { setSearch(event.target.value); setPage(1); }} /></span></label>
          <PopupSelect ariaLabel="Branch status filter" label="Status" value={status} options={statusOptions} onChange={(value) => { setStatus(value as BranchStatusFilter); setPage(1); }} floatingMenu />
          <ActionButton type="button" icon={<RotateCcw />} className="button-secondary" onClick={clearFilters} disabled={!hasFilters}>Clear filters</ActionButton>
          <button type="button" className="button-secondary accounts-columns-toggle" onClick={() => setShowColumnMenu((current) => !current)} aria-label="Show or hide columns" title="Columns" aria-expanded={showColumnMenu} aria-controls="branch-columns"><TableColumnsSplit size={16} aria-hidden="true" /></button>
        </div>
        <ColumnVisibilityMenu open={showColumnMenu} id="branch-columns">
          {columns.map((column) => <label key={String(column.key)} className="clients-column-option"><input type="checkbox" checked={visibleColumns.has(String(column.key))} onChange={() => setVisibleColumns((current) => { const next = new Set(current); const key = String(column.key); if (next.has(key)) next.delete(key); else next.add(key); return next; })} />{column.header}</label>)}
        </ColumnVisibilityMenu>

        {forbidden ? (
          <ForbiddenState message="Your role cannot view branches. Ask an administrator for the branch view permission." />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void loadBranches(search)} />
        ) : loading ? (
          <LoadingState label="Loading branches…" />
        ) : (
          <DataGrid
            caption="Branches"
            columns={displayedColumns}
            rows={visibleRows}
            serialOffset={(page - 1) * pageSize}
            rowKey={(branch) => branch.id}
            empty={(
              <EmptyState
                title={hasFilters ? 'No branches match.' : 'No branches yet.'}
                description={hasFilters
                  ? 'Change the search or status filter to see other branches.'
                  : 'Add the first branch so members, users and transactions can be scoped to it.'}
              />
            )}
            footer={pagination}
          />
        )}
      </section>

      {!loading && !error && !forbidden && filtered.length === 0 && canCreate && !hasFilters && (
        <p className="branch-empty-action">
          <Link className="button-primary" to="/settings/branch/add">
            <Plus size={14} aria-hidden="true" />
            Add branch
          </Link>
        </p>
      )}

      <Modal
        title="Branch details"
        open={viewingBranch !== null}
        onClose={() => setViewingBranch(null)}
      >
        {viewingBranch && <dl className="resource-details">
          <div><dt>Branch name</dt><dd>{viewingBranch.name}</dd></div>
          <div><dt>Branch code</dt><dd>{viewingBranch.code || '—'}</dd></div>
          <div><dt>Address</dt><dd>{viewingBranch.address || '—'}</dd></div>
          <div><dt>Region</dt><dd>{viewingBranch.regionName || '—'}</dd></div>
          <div><dt>District</dt><dd>{viewingBranch.districtName || '—'}</dd></div>
          <div><dt>Ward</dt><dd>{viewingBranch.wardName || '—'}</dd></div>
          <div><dt>Employees</dt><dd>{viewingBranch.numberOfEmployees}</dd></div>
          <div><dt>Status</dt><dd>{viewingBranch.isActive ? 'Active' : 'Inactive'}</dd></div>
          <div><dt>Default branch</dt><dd>{viewingBranch.isDefault ? 'Yes' : 'No'}</dd></div>
          <div><dt>Ledger code</dt><dd>{viewingBranch.ledgerCode || '—'}</dd></div>
        </dl>}
        {viewingBranch && <>
          <h3 className="branch-detail-section-title">Weekly schedule</h3>
          <dl className="resource-details branch-schedule-details">
            {viewingBranch.weeklySchedule.map((day) => <div key={day.day}><dt>{day.day}</dt><dd>{day.isOpen ? (day.open || '') + '–' + (day.close || '') : 'Closed'}</dd></div>)}
          </dl>
          <h3 className="branch-detail-section-title">Special dates</h3>
          {viewingBranch.specialDates.length ? <dl className="resource-details branch-schedule-details">
            {viewingBranch.specialDates.map((date) => <div key={date.date}><dt>{date.date}</dt><dd>{date.name} · {date.isClosed ? 'Closed' : (date.open || '') + '–' + (date.close || '')}</dd></div>)}
          </dl> : <p>No special dates configured.</p>}
        </>}
      </Modal>
      <Modal
        title="Delete branch"
        open={pendingDelete !== null}
        onClose={() => { if (!deleting) setPendingDelete(null); }}
        footer={<><ActionButton type="button" icon={<X />} className="button-secondary" disabled={deleting} onClick={() => setPendingDelete(null)}>Cancel</ActionButton><ActionButton type="button" icon={<Trash2 />} className="button-primary" disabled={deleting} onClick={() => void confirmDeleteBranch()}>{deleting ? 'Deleting…' : 'Delete branch'}</ActionButton></>}
      >
        <p>Delete branch {pendingDelete?.name}? The default branch cannot be deleted, and branches linked to users, clients, tellers, or loans are protected.</p>
      </Modal>

      <p className="branch-hint">
        <Building2 size={14} aria-hidden="true" />
        The default branch is listed first. Branch codes are optional.
      </p>
    </>
  );
}
