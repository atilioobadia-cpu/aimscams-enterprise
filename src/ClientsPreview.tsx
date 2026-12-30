import { useCallback, useEffect, useState } from 'react';
import './clients-preview.css';
import { apiGet, isApiError } from './api/client';
import { usePagedRows } from './ui/Pagination';
import { formatDate } from './ui/format';
import { RowActionsMenu, type RowAction } from './ui/RowActionsMenu';
import { formatEnum } from './ui/enumLabels';
import { RotateCcw, Search, TableColumnsSplit, UserPlus, UsersRound } from 'lucide-react';
import { ActionButton } from './ui/ActionButton';
import ClientPreviewDialog from './ClientPreviewDialog';
import ClientEditDialog from './ClientEditDialog';
import GroupPreviewDialog from './GroupPreviewDialog';
import ClientDetailDialog from './ClientDetailDialog';
import { PopupSelect } from './ui/PopupSelect';
import { maskEmail, maskPhone } from './ui/mask';

function maskNationalId(value: string): string {
  if (value.length <= 5) return value;
  const prefix = value.slice(0, 3);
  const suffix = value.slice(-2);
  const stars = '*'.repeat(value.length - 5);
  return `${prefix}${stars}${suffix}`;
}

type Client = {
  id: string;
  memberNo?: string | null;
  fullName: string;
  clientType: string;
  status: string;
  referenceNo: string;
  phone: string | null;
  email: string | null;
  nationalId?: string | null;
  kycStatus?: string | null;
  joinedAt?: string | null;
  groupId?: string | null;
};

const ALL_COLUMNS = ['Member ID', 'Full name', 'Reference number', 'National ID', 'Type', 'Phone number', 'Email address', 'Status', 'KYC status', 'Date of joining', 'Group name'] as const;

export default function ClientsPreview() {
  const [clients, setClients] = useState<Client[]>([]);
  const [groupNames, setGroupNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const [editingClientId, setEditingClientId] = useState<string | null>(null);
  const [showGroupPreview, setShowGroupPreview] = useState(false);
  const [detailClientId, setDetailClientId] = useState<string | null>(null);
  const [columnMenuState, setColumnMenuState] = useState<'closed' | 'open' | 'closing'>('closed');
  const [selectedClients, setSelectedClients] = useState<Set<string>>(new Set());
  const showColumnMenu = columnMenuState === 'open';
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(new Set(ALL_COLUMNS));
  const query = search.trim().toLocaleLowerCase();
  const filteredClients = clients.filter((client) => {
    const matchesSearch = [client.memberNo, client.fullName, client.referenceNo, client.phone, client.email]
      .some((value) => value?.toLocaleLowerCase().includes(query));
    return matchesSearch && (!type || client.clientType === type) && (!status || client.status === status);
  });
  const { visibleRows, pagination, setPage, page, pageSize } = usePagedRows(filteredClients, 'Clients', 'clients', { showBoundaryControls: true });
  const types = [...new Set(clients.map((client) => client.clientType))].sort();
  const statuses = [...new Set(clients.map((client) => client.status))].sort();


  const loadClients = useCallback(async (signal?: AbortSignal) => {
    try {
      const data = await apiGet<unknown>('/api/clients', signal);
      if (signal?.aborted) return;
      if (!Array.isArray(data)) throw new Error('Unexpected clients response');
      setClients(data);
      setLoading(false);
      apiGet<Array<{ id?: string; name?: string }>>('/api/groups', signal)
        .then((groups) => {
          if (signal?.aborted || !Array.isArray(groups)) return;
          const lookup: Record<string, string> = {};
          for (const g of groups) {
            if (g.id && g.name) lookup[g.id] = g.name;
          }
          setGroupNames(lookup);
        })
        .catch(() => {});
    } catch (error) {
      if (signal?.aborted) return;
      const status = isApiError(error) ? error.status : null;
      setError(status === 401 ? 'Sign in to view clients.'
        : status === 403 ? 'You do not have access to clients.'
        : 'Could not load clients.');
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadClients(controller.signal);
    return () => controller.abort();
  }, [loadClients]);

  function toggleColumn(column: string) {
    setVisibleColumns((prev) => {
      const next = new Set(prev);
      if (next.has(column)) next.delete(column); else next.add(column);
      return next;
    });
  }

  const colVisible = (name: string) => visibleColumns.has(name);
  const visibleColumnCount = ALL_COLUMNS.filter(colVisible).length + 3;

  return (
    <>
      <div className="shell-heading clients-page-heading">
        <h1 id="clients-title">Clients</h1>
        <div className="panel-actions">
          {!loading && !error && <ActionButton type="button" icon={<UserPlus />} className="button-primary client-create-action" onClick={() => setShowPreview(true)}>Add Client</ActionButton>}
          {!loading && !error && <ActionButton type="button" icon={<UsersRound />} className="button-secondary client-create-action client-create-action-secondary" onClick={() => setShowGroupPreview(true)}>Add Group</ActionButton>}
        </div>
      </div>
      <section className="shell-panel clients-panel" aria-labelledby="clients-title">
        {!loading && !error && (
          <div className="clients-filters">
            <label className="clients-filter-search">
              <span className="clients-filter-label">Search</span>
              <span className="clients-search-field">
                <Search size={16} aria-hidden="true" />
                <input type="search" name="search-clients" aria-label="Search clients" placeholder="Search clients" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
              </span>
            </label>
            <PopupSelect
              label="Type"
              ariaLabel="Type"
              value={type}
              className="clients-filter-select"
              floatingMenu
              menuMaxHeight={360}
              menuClassName="clients-filter-menu"
              options={[{ value: '', label: 'All types' }, ...types.map((value) => ({ value, label: formatEnum(value) }))]}
              onChange={(value) => { setType(value); setPage(1); }}
            />
            <PopupSelect
              label="Status"
              ariaLabel="Status"
              value={status}
              className="clients-filter-select"
              floatingMenu
              menuMaxHeight={360}
              menuClassName="clients-filter-menu"
              options={[{ value: '', label: 'All statuses' }, ...statuses.map((value) => ({ value, label: formatEnum(value) }))]}
              onChange={(value) => { setStatus(value); setPage(1); }}
            />
            <div className="clients-filter-actions">
              <button type="button" className="clients-clear-filters" onClick={() => { setSearch(''); setType(''); setStatus(''); setPage(1); }}><RotateCcw size={15} aria-hidden="true" />Clear filters</button>
              <button type="button" className="button-secondary clients-columns-toggle" onClick={() => setColumnMenuState((state) => state === 'open' ? 'closing' : 'open')} aria-label="Show or hide columns" aria-expanded={showColumnMenu} title="Columns">
                <TableColumnsSplit size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
        {columnMenuState !== 'closed' && !loading && !error && (
          <fieldset
            className={`clients-column-menu${columnMenuState === 'closing' ? ' is-closing' : ' is-opening'}`}
            aria-label="Client table columns"
            aria-hidden={columnMenuState !== 'open'}
            disabled={columnMenuState !== 'open'}
            onAnimationEnd={(event) => {
              if (event.animationName === 'column-chooser-exit') setColumnMenuState('closed');
            }}
          >
            {ALL_COLUMNS.map((column) => (
              <label key={column} className="clients-column-option">
                <input type="checkbox" checked={visibleColumns.has(column)} onChange={() => toggleColumn(column)} />
                {column}
              </label>
            ))}
          </fieldset>
        )}
        <div className="clients-grid-area">
          <div className="grid-wrap clients-table-scroll">
          <table className="data-grid">
              <thead>
                <tr>
                  <th scope="col">S/N</th>
                  <th scope="col" className="clients-select-heading"><input type="checkbox" aria-label="Select all visible clients" checked={visibleRows.length > 0 && visibleRows.every((row) => selectedClients.has(row.id))} onChange={(event) => setSelectedClients((current) => { const next = new Set(current); for (const row of visibleRows) { if (event.target.checked) next.add(row.id); else next.delete(row.id); } return next; })} /></th>
                  {colVisible('Member ID') && <th scope="col">Member ID</th>}
                  {colVisible('Full name') && <th scope="col">Full name</th>}
                  {colVisible('Reference number') && <th scope="col">Reference number</th>}
                  {colVisible('National ID') && <th scope="col">National ID</th>}
                  {colVisible('Type') && <th scope="col">Type</th>}
                  {colVisible('Phone number') && <th scope="col">Phone number</th>}
                  {colVisible('Email address') && <th scope="col">Email address</th>}
                  {colVisible('Status') && <th scope="col">Status</th>}
                  {colVisible('KYC status') && <th scope="col">KYC status</th>}
                  {colVisible('Date of joining') && <th scope="col">Date of joining</th>}
                  {colVisible('Group name') && <th scope="col">Group name</th>}
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {(loading || error || filteredClients.length === 0) && (
                  <tr>
                    <td className="grid-empty" colSpan={visibleColumnCount} role={error ? 'alert' : 'status'}>
                      {loading ? 'Loading clients…' : error ?? (clients.length === 0 ? 'No clients found.' : 'No clients match the filters.')}
                    </td>
                  </tr>
                )}
                {visibleRows.map((c, index) => {
                  const actions: RowAction[] = [
                    { ariaLabel: `View ${c.fullName}`, label: 'View', onSelect: () => setDetailClientId(c.id) },
                    { ariaLabel: `Edit ${c.fullName}`, label: 'Edit', onSelect: () => setEditingClientId(c.id) },
                  ];
                  return (
                    <tr key={c.id} className="client-row-clickable" onClick={() => setDetailClientId(c.id)} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setDetailClientId(c.id); } }}>
                      <td>{(page - 1) * pageSize + index + 1}</td>
                      <td className="clients-select-cell"><input type="checkbox" aria-label={`Select ${c.fullName}`} checked={selectedClients.has(c.id)} onClick={(event) => event.stopPropagation()} onChange={(event) => setSelectedClients((current) => { const next = new Set(current); if (event.target.checked) next.add(c.id); else next.delete(c.id); return next; })} /></td>
                      {colVisible('Member ID') && <td>{c.memberNo || 'N/A'}</td>}
                      {colVisible('Full name') && <td>{c.fullName}</td>}
                      {colVisible('Reference number') && <td className="reference-cell"><span>{c.referenceNo}</span></td>}
                      {colVisible('National ID') && <td className="privacy-cell privacy-national"><span>{c.nationalId ? maskNationalId(c.nationalId) : 'N/A'}</span></td>}
                      {colVisible('Type') && <td>{formatEnum(c.clientType)}</td>}
                      {colVisible('Phone number') && <td className="privacy-cell privacy-phone"><span>{c.phone ? maskPhone(c.phone) : 'N/A'}</span></td>}
                      {colVisible('Email address') && <td className="privacy-cell privacy-email"><span data-preserve-case>{c.email ? maskEmail(c.email) : 'N/A'}</span></td>}
                      {colVisible('Status') && <td className="status-cell"><span className={`status-pill is-${String(c.status).toLowerCase()}`}>{formatEnum(c.status)}</span></td>}
                      {colVisible('KYC status') && <td className="status-cell"><span className={`status-pill is-${String(c.kycStatus ?? '').toLowerCase()}`}>{formatEnum(c.kycStatus)}</span></td>}
                      {colVisible('Date of joining') && <td>{c.joinedAt ? formatDate(c.joinedAt) : 'N/A'}</td>}
                      {colVisible('Group name') && <td>{c.groupId ? (groupNames[c.groupId] ?? clients.find((g) => g.id === c.groupId)?.fullName ?? 'Unassigned') : 'N/A'}</td>}
                      <td onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}><RowActionsMenu ariaLabel={`Actions for ${c.fullName}`} items={actions} orientation="vertical" triggerClassName="client-row-actions-trigger" /></td>
                    </tr>
                  );
                })}
              </tbody>
          </table>
          </div>
          {pagination}
        </div>
      </section>
      {showPreview && <ClientPreviewDialog onClose={() => setShowPreview(false)} />}
      {editingClientId && <ClientEditDialog clientId={editingClientId} onSaved={() => { void loadClients(); }} onClose={() => setEditingClientId(null)} />}
      {showGroupPreview && <GroupPreviewDialog onClose={() => setShowGroupPreview(false)} />}
      {detailClientId && <ClientDetailDialog clientId={detailClientId} onClose={() => setDetailClientId(null)} />}
    </>
  );
}
