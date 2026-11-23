import { useCallback, useEffect, useRef, useState } from 'react';
import { Building2, Plus } from 'lucide-react';
import { isApiError } from '../api/client';
import { Link, useRouter } from '../routing/router';
import { useAuth } from '../session/AuthProvider';
import { DataGrid, type Column } from '../ui/DataGrid';
import { FilterBar, SearchInput, SelectFilter } from '../ui/FilterBar';
import { usePagedRows } from '../ui/Pagination';
import { PageHeader } from '../ui/PageHeader';
import { RowActionsMenu } from '../ui/RowActionsMenu';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { listBranches, type Branch } from './branches';
import './branches.css';

type BranchStatusFilter = '' | 'open' | 'closed';

const statusOptions = [
  { value: '', label: 'All statuses' },
  { value: 'open', label: 'Open' },
  { value: 'closed', label: 'Closed' },
] as const;

export default function BranchListPage() {
  const { navigate } = useRouter();
  const { can } = useAuth();
  const canCreate = can('settings.branch.create');
  const canEdit = can('settings.branch.edit');

  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<BranchStatusFilter>('');
  const [showStatus, setShowStatus] = useState(false);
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
          <span>{branch.name}</span>
          {branch.isDefault && <span className="branch-default-badge">(default)</span>}
        </span>
      ),
    },
    { key: 'code', header: 'Branch code', width: '12%', render: (branch) => branch.code || 'N/A' },
    { key: 'address', header: 'Address', width: '20%', render: (branch) => branch.address || 'N/A' },
    { key: 'region', header: 'Region', render: (branch) => branch.regionName || 'N/A' },
    { key: 'district', header: 'District', render: (branch) => branch.districtName || 'N/A' },
    { key: 'ward', header: 'Ward', render: (branch) => branch.wardName || 'N/A' },
    ...(canEdit ? [{
      key: 'actions',
      header: 'Actions',
      render: (branch: Branch) => (
        <span className="resource-row-actions">
          <RowActionsMenu
            ariaLabel={`Actions for branch ${branch.name}`}
            items={[{
              ariaLabel: `Edit ${branch.name}`,
              label: 'Edit',
              onSelect: () => navigate(`/settings/branch/edit/${encodeURIComponent(branch.id)}`),
            }]}
          />
        </span>
      ),
    }] : []),
  ];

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
        <FilterBar
          actions={(
            <>
              {hasFilters && (
                <button type="button" className="button-secondary" onClick={clearFilters}>
                  Clear filters
                </button>
              )}
              <button
                type="button"
                className="button-secondary"
                aria-expanded={showStatus}
                aria-controls="branch-status-filter"
                onClick={() => setShowStatus((current) => !current)}
              >
                Add filters
              </button>
            </>
          )}
        >
          <SearchInput
            label="Search branches"
            value={search}
            onChange={(value) => { setSearch(value); setPage(1); }}
            placeholder="Search"
          />
          {showStatus && (
            <span id="branch-status-filter">
              <SelectFilter
                label="Filter by status"
                value={status}
                onChange={(value) => { setStatus(value as BranchStatusFilter); setPage(1); }}
                options={statusOptions}
              />
            </span>
          )}
        </FilterBar>

        {forbidden ? (
          <ForbiddenState message="Your role cannot view branches. Ask an administrator for the branch view permission." />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void loadBranches(search)} />
        ) : loading ? (
          <LoadingState label="Loading branches…" />
        ) : (
          <DataGrid
            caption="Branches"
            columns={columns}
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

      <p className="branch-hint">
        <Building2 size={14} aria-hidden="true" />
        The default branch is listed first. Branch codes are optional.
      </p>
    </>
  );
}
