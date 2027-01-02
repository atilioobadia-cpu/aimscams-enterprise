import { useCallback, useEffect, useState } from 'react';
import './clients-preview.css';
import { apiGet, apiGetCached, isApiError } from './api/client';
import { usePagedRows } from './ui/Pagination';
import { formatDate } from './ui/format';
import { RowActionsMenu, type RowAction } from './ui/RowActionsMenu';
import { formatEnum } from './ui/enumLabels';
import { Check, ChevronDown, Copy, Link2, Plus, RotateCcw, Search, TableColumnsSplit, UserPlus, Users, UsersRound, X } from 'lucide-react';
import { ActionButton } from './ui/ActionButton';
import { Modal } from './ui/Modal';
import { notify } from './ui/notify';
import { useRouter } from './routing/router';
import ClientEditDialog from './ClientEditDialog';
import ClientDetailDialog from './ClientDetailDialog';
import { PopupSelect } from './ui/PopupSelect';
import { maskEmail, maskPhone } from './ui/mask';

const AVATAR_PALETTE = [
  '#087bb5',
  '#0369a1',
  '#1d4ed8',
  '#2563eb',
  '#0284c7',
  '#4f46e5',
  '#334155',
  '#0e7490',
];

function avatarColorFor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length];
}

function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'C';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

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
  const { navigate } = useRouter();
  const [clients, setClients] = useState<Client[]>([]);
  const [groupNames, setGroupNames] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [kycFilter, setKycFilter] = useState('');
  const [groupFilter, setGroupFilter] = useState('');
  const [showExtraFilters, setShowExtraFilters] = useState(false);
  const [showActivationModal, setShowActivationModal] = useState(false);
  const [activationClientId, setActivationClientId] = useState('');
  const [activationCopied, setActivationCopied] = useState(false);
  const [editingClientId, setEditingClientId] = useState<string | null>(null);
  const [detailClientId, setDetailClientId] = useState<string | null>(null);
  const [columnMenuState, setColumnMenuState] = useState<'closed' | 'open' | 'closing'>('closed');
  const [selectedClients, setSelectedClients] = useState<Set<string>>(new Set());
  const showColumnMenu = columnMenuState === 'open';
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(new Set(ALL_COLUMNS));
  const query = search.trim().toLocaleLowerCase();
  const filteredClients = clients.filter((client) => {
    const matchesSearch = [client.memberNo, client.fullName, client.referenceNo, client.phone, client.email]
      .some((value) => value?.toLocaleLowerCase().includes(query));
    return (
      matchesSearch &&
      (!type || client.clientType === type) &&
      (!status || client.status === status) &&
      (!kycFilter || (client.kycStatus ?? '') === kycFilter) &&
      (!groupFilter || (client.groupId ?? '') === groupFilter)
    );
  });
  const { visibleRows, pagination, setPage, page, pageSize } = usePagedRows(filteredClients, 'Clients', 'clients', { showBoundaryControls: true });
  const types = [...new Set(clients.map((client) => client.clientType))].sort();
  const statuses = [...new Set(clients.map((client) => client.status))].sort();
  const kycStatuses = [...new Set(clients.map((client) => client.kycStatus ?? '').filter(Boolean))].sort();
  const groupOptions = Object.entries(groupNames)
    .map(([id, name]) => ({ value: id, label: name }))
    .sort((a, b) => a.label.localeCompare(b.label));
  const activeExtraFilterCount = (kycFilter ? 1 : 0) + (groupFilter ? 1 : 0);
  const activationLink = typeof window !== 'undefined'
    ? `${window.location.origin}/accept-invitation${activationClientId ? `?clientId=${encodeURIComponent(activationClientId)}` : ''}`
    : `/accept-invitation${activationClientId ? `?clientId=${encodeURIComponent(activationClientId)}` : ''}`;

  async function copyActivationLink() {
    try {
      await navigator.clipboard.writeText(activationLink);
      setActivationCopied(true);
      notify.success({ title: 'Link copied', message: 'Client activation link copied to clipboard.' });
      window.setTimeout(() => setActivationCopied(false), 1800);
    } catch {
      notify.error({ title: 'Copy failed', message: 'Select and copy the activation link manually.' });
    }
  }


  const loadClients = useCallback(async (signal?: AbortSignal) => {
    try {
      const data = await apiGet<unknown>('/api/clients', signal);
      if (signal?.aborted) return;
      if (!Array.isArray(data)) throw new Error('Unexpected clients response');
      setClients(data);
      setLoading(false);
      const hasGroupedClients = data.some((client) => typeof client?.groupId === 'string' && client.groupId.length > 0);
      if (hasGroupedClients) {
        apiGetCached<Array<{ id?: string; name?: string }>>('/api/groups', 60_000, signal)
          .then((groups) => {
            if (signal?.aborted || !Array.isArray(groups)) return;
            const lookup: Record<string, string> = {};
            for (const g of groups) {
              if (g.id && g.name) lookup[g.id] = g.name;
            }
            setGroupNames(lookup);
          })
          .catch(() => {});
      }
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

  useEffect(() => {
    if (!showExtraFilters || Object.keys(groupNames).length > 0) return;
    const controller = new AbortController();
    apiGetCached<Array<{ id?: string; name?: string }>>('/api/groups', 60_000, controller.signal)
      .then((groups) => {
        if (controller.signal.aborted || !Array.isArray(groups)) return;
        const lookup: Record<string, string> = {};
        for (const g of groups) {
          if (g.id && g.name) lookup[g.id] = g.name;
        }
        setGroupNames(lookup);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [showExtraFilters, groupNames]);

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
        <h1 id="clients-title">
          <Users size={20} aria-hidden="true" className="clients-title-icon" />
          Clients
        </h1>
        <div className="panel-actions">
          {!loading && !error && <ActionButton type="button" icon={<UserPlus />} className="button-secondary client-create-action client-create-action-outlined" onClick={() => navigate('/clients/create')}>Add Client</ActionButton>}
          {!loading && !error && <ActionButton type="button" icon={<UsersRound />} className="button-secondary client-create-action client-create-action-outlined" onClick={() => navigate('/clients/create-group')}>Add Group</ActionButton>}
          {!loading && !error && <ActionButton type="button" icon={<Link2 />} className="button-secondary client-create-action client-create-action-outlined" onClick={() => { setActivationCopied(false); setShowActivationModal(true); }}>Client Activation Link</ActionButton>}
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
              <button
                type="button"
                className={`clients-add-filters-btn${showExtraFilters || activeExtraFilterCount > 0 ? ' is-active' : ''}`}
                aria-expanded={showExtraFilters}
                onClick={() => setShowExtraFilters((current) => !current)}
              >
                <Plus size={14} aria-hidden="true" />
                <span>Add Filters{activeExtraFilterCount > 0 ? ` (${activeExtraFilterCount})` : ''}</span>
                <ChevronDown size={14} aria-hidden="true" />
              </button>
              <button type="button" className="clients-clear-filters" onClick={() => { setSearch(''); setType(''); setStatus(''); setKycFilter(''); setGroupFilter(''); setPage(1); }}><RotateCcw size={15} aria-hidden="true" />Clear filters</button>
              <button type="button" className="button-secondary clients-columns-toggle" onClick={() => setColumnMenuState((state) => state === 'open' ? 'closing' : 'open')} aria-label="Show or hide columns" aria-expanded={showColumnMenu} title="Columns">
                <TableColumnsSplit size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
        {showExtraFilters && !loading && !error && (
          <section className="clients-extra-filters" aria-label="Additional client filters">
            <PopupSelect
              label="KYC status"
              ariaLabel="KYC status"
              value={kycFilter}
              className="clients-filter-select"
              floatingMenu
              menuMaxHeight={320}
              menuClassName="clients-filter-menu"
              options={[{ value: '', label: 'All KYC statuses' }, ...kycStatuses.map((value) => ({ value, label: formatEnum(value) }))]}
              onChange={(value) => { setKycFilter(value); setPage(1); }}
            />
            <PopupSelect
              label="Group"
              ariaLabel="Group"
              value={groupFilter}
              className="clients-filter-select"
              floatingMenu
              menuMaxHeight={320}
              menuClassName="clients-filter-menu"
              options={[{ value: '', label: 'All groups' }, ...groupOptions]}
              onChange={(value) => { setGroupFilter(value); setPage(1); }}
            />
          </section>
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
            <caption className="visually-hidden">Clients</caption>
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
                      {colVisible('Full name') && (
                        <td>
                          <span className="client-name-cell">
                            <span className="client-avatar-badge" style={{ background: avatarColorFor(c.fullName) }} aria-hidden="true">
                              {initialsFor(c.fullName)}
                            </span>
                            <span className="client-full-name-text">{c.fullName}</span>
                          </span>
                        </td>
                      )}
                      {colVisible('Reference number') && <td className="reference-cell"><span>{c.referenceNo}</span></td>}
                      {colVisible('National ID') && <td className="privacy-cell privacy-national"><span>{c.nationalId ? maskNationalId(c.nationalId) : 'N/A'}</span></td>}
                      {colVisible('Type') && <td>{formatEnum(c.clientType)}</td>}
                      {colVisible('Phone number') && (
                        <td className="privacy-cell privacy-phone">
                          {c.phone ? <span className="client-phone-pill">{maskPhone(c.phone)}</span> : <span>N/A</span>}
                        </td>
                      )}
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
      <Modal
        open={showActivationModal}
        title="Client activation link"
        size="md"
        onClose={() => setShowActivationModal(false)}
        footer={
          <>
            <ActionButton type="button" icon={<X />} className="button-secondary" onClick={() => setShowActivationModal(false)}>Close</ActionButton>
            <ActionButton type="button" icon={activationCopied ? <Check /> : <Copy />} className="button-primary" onClick={() => void copyActivationLink()}>
              {activationCopied ? 'Copied' : 'Copy link'}
            </ActionButton>
          </>
        }
      >
        <div className="clients-activation-modal">
          <p className="clients-activation-hint">Share this onboarding link so a client can activate portal access. Optionally bind it to a specific member.</p>
          <PopupSelect
            label="Client (optional)"
            ariaLabel="Client for activation link"
            value={activationClientId}
            floatingMenu
            menuMaxHeight={280}
            options={[{ value: '', label: 'General institution activation' }, ...clients.map((client) => ({ value: client.id, label: `${client.fullName}${client.memberNo ? ` (${client.memberNo})` : ''}` }))]}
            onChange={(value) => { setActivationClientId(value); setActivationCopied(false); }}
          />
          <label className="clients-activation-field">
            <span>Activation URL</span>
            <input type="text" readOnly value={activationLink} aria-label="Activation URL" onFocus={(event) => event.currentTarget.select()} />
          </label>
        </div>
      </Modal>
      {editingClientId && <ClientEditDialog clientId={editingClientId} onSaved={() => { void loadClients(); }} onClose={() => setEditingClientId(null)} />}
      {detailClientId && (
        <ClientDetailDialog
          clientId={detailClientId}
          onUpdated={() => { void loadClients(); }}
          onEdit={(id) => { setDetailClientId(null); setEditingClientId(id); }}
          onClose={() => setDetailClientId(null)}
        />
      )}
    </>
  );
}
