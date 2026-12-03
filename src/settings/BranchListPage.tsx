import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { Building2, MoreVertical, Pencil, Plus, RotateCcw, Search, TableColumnsSplit, Trash2, X } from 'lucide-react';
import { isApiError } from '../api/client';
import { Link, useRouter } from '../routing/router';
import { useAuth } from '../session/AuthProvider';
import { DataGrid, type Column } from '../ui/DataGrid';
import { usePagedRows } from '../ui/Pagination';
import { PageHeader } from '../ui/PageHeader';
import DescriptionPanel from '../ui/DescriptionPanel';
import { ActionButton } from '../ui/ActionButton';
import { PopupSelect } from '../ui/PopupSelect';
import { ColumnVisibilityMenu } from '../ui/ColumnVisibilityMenu';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { deleteBranch, listBranches, type Branch } from './branches';
import { Modal } from '../ui/Modal';
import { useToast } from '../ui/Toast';
import './branches.css';

type BranchStatusFilter = '' | 'open' | 'closed';

const statusOptions = [
  { value: '', label: 'All statuses' },
  { value: 'open', label: 'Open' },
  { value: 'closed', label: 'Closed' },
] as const;

type BranchRowAction = {
  id: 'edit' | 'delete';
  label: string;
  ariaLabel: string;
  onSelect: () => void;
};

const BRANCH_ACTION_MENU_WIDTH = 176;

function BranchActionsMenu({
  branch,
  canEdit,
  canDelete,
  onEdit,
  onDelete,
}: {
  branch: Branch;
  canEdit: boolean;
  canDelete: boolean;
  onEdit: (branch: Branch) => void;
  onDelete: (branch: Branch) => void;
}) {
  const actions: BranchRowAction[] = [];
  if (canEdit) {
    actions.push({
      id: 'edit',
      label: 'Edit',
      ariaLabel: `Edit ${branch.name}`,
      onSelect: () => onEdit(branch),
    });
  }
  if (canDelete && !branch.isDefault) {
    actions.push({
      id: 'delete',
      label: 'Delete',
      ariaLabel: `Delete branch ${branch.name}`,
      onSelect: () => onDelete(branch),
    });
  }

  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const menuId = useId();
  const menuLabel = `Actions for branch ${branch.name}`;

  const place = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = document.documentElement.clientHeight;
    const menuHeight = actions.length * 32 + 8;
    const left = Math.max(8, Math.min(rect.right - BRANCH_ACTION_MENU_WIDTH, viewportWidth - BRANCH_ACTION_MENU_WIDTH - 8));
    const below = rect.bottom + 4;
    const top = below + menuHeight > viewportHeight && rect.top - menuHeight - 4 > 0
      ? rect.top - menuHeight - 4
      : below;
    setPosition({ top, left });
  }, [actions.length]);

  useEffect(() => {
    if (!open) return;
    place();
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, place]);

  useEffect(() => {
    if (open) itemRefs.current[0]?.focus();
  }, [open]);

  function onMenuKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const current = itemRefs.current.indexOf(document.activeElement as HTMLButtonElement | null);
    const step = event.key === 'ArrowDown' ? 1 : -1;
    const next = current === -1 ? 0 : (current + step + actions.length) % actions.length;
    itemRefs.current[next]?.focus();
  }

  if (actions.length === 0) return null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="branch-actions-trigger"
        aria-label={menuLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={(event) => { event.stopPropagation(); setOpen((value) => !value); }}
      >
        <MoreVertical size={16} aria-hidden="true" />
      </button>
      {open && createPortal(
        <div
          ref={menuRef}
          id={menuId}
          className="branch-actions-menu"
          role="menu"
          aria-label={menuLabel}
          style={{ top: position.top, left: position.left, width: BRANCH_ACTION_MENU_WIDTH }}
          onKeyDown={onMenuKeyDown}
        >
          {actions.map((action, index) => (
            <button
              key={action.id}
              ref={(node) => { itemRefs.current[index] = node; }}
              type="button"
              role="menuitem"
              className={`branch-actions-menu-item${action.id === 'delete' ? ' branch-actions-menu-item--danger' : ''}`}
              aria-label={action.ariaLabel}
              onClick={(event) => {
                event.stopPropagation();
                setOpen(false);
                triggerRef.current?.focus();
                action.onSelect();
              }}
            >
              {action.id === 'edit' ? <Pencil size={14} aria-hidden="true" /> : <Trash2 size={14} aria-hidden="true" />}
              {action.label}
            </button>
          ))}
        </div>,
        document.body,
      )}
    </>
  );
}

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
      await deleteBranch(pendingDelete.id);
      show('Branch deleted.', 'success');
      setPendingDelete(null);
      void loadBranches(search);
    } catch (failure) {
      show(isApiError(failure) ? failure.message : 'Could not delete this branch.', 'error');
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
        <span className="branch-row-actions">
          <BranchActionsMenu
            branch={branch}
            canEdit={canEdit}
            canDelete={canDelete}
            onEdit={(target) => navigate(`/settings/branch/edit/${encodeURIComponent(target.id)}`)}
            onDelete={setPendingDelete}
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

      <div className="ui-page-with-description">
        <DescriptionPanel
          systemName="AIMSCAMS Enterprise"
          title="Branches"
          stepLabel="1/1"
          breadcrumb={['Settings', 'Branches']}
          outline="This screen registers and manages branches. Branches scope users, members, products and transactions."
          steps={[
            { number: 1, text: 'Click "New branch" to add a branch.' },
            { number: 2, text: 'Search or filter the branch list.' },
            { number: 3, text: 'Select a branch to view or edit its details.' },
            { number: 4, text: 'Use column visibility to customise the grid.' },
          ]}
          notes={['At least one branch must remain active for operations.']}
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
      </div>

      <Modal
        title="Branch details"
        open={viewingBranch !== null}
        onClose={() => setViewingBranch(null)}
      >
        {viewingBranch && <dl className="branch-detail-list">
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
          <dl className="branch-detail-list branch-schedule-details">
            {viewingBranch.weeklySchedule.map((day) => <div key={day.day}><dt>{day.day}</dt><dd>{day.isOpen ? `${day.open || ''}–${day.close || ''}` : 'Closed'}</dd></div>)}
          </dl>
          <h3 className="branch-detail-section-title">Special dates</h3>
          {viewingBranch.specialDates.length ? <dl className="branch-detail-list branch-schedule-details">
            {viewingBranch.specialDates.map((date) => <div key={date.date}><dt>{date.date}</dt><dd>{date.name} · {date.isClosed ? 'Closed' : `${date.open || ''}–${date.close || ''}`}</dd></div>)}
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
