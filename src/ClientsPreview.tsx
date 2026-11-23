import { useEffect, useState } from 'react';
import './clients-preview.css';
import { apiGet, isApiError } from './api/client';
import { usePagedRows } from './ui/Pagination';
import { RowActionsMenu, type RowAction } from './ui/RowActionsMenu';
import { ArrowUpRight, TableColumnsSplit } from 'lucide-react';
import ClientPreviewDialog from './ClientPreviewDialog';
import GroupPreviewDialog from './GroupPreviewDialog';
import ClientDetailDialog from './ClientDetailDialog';

type Client = {
  id: string;
  fullName: string;
  clientType: string;
  status: string;
  referenceNo: string;
  phone: string | null;
  email: string | null;
};

const ALL_COLUMNS = ['Member ID', 'Full name', 'Reference number', 'National ID', 'Type', 'Phone number', 'Email address', 'Status', 'KYC status', 'Date of joining', 'Group name'] as const;

export default function ClientsPreview() {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const [showGroupPreview, setShowGroupPreview] = useState(false);
  const [detailClientId, setDetailClientId] = useState<string | null>(null);
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [showColumnMenu, setShowColumnMenu] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(new Set(ALL_COLUMNS));
  const query = search.trim().toLocaleLowerCase();
  const filteredClients = clients.filter((client) => {
    const matchesSearch = [client.fullName, client.referenceNo, client.phone, client.email]
      .some((value) => value?.toLocaleLowerCase().includes(query));
    return matchesSearch && (!type || client.clientType === type) && (!status || client.status === status);
  });
  const { visibleRows, pagination, setPage } = usePagedRows(filteredClients, 'Clients', 'clients');
  const selectedClient = filteredClients.find((client) => client.id === selectedClientId) ?? null;
  const types = [...new Set(clients.map((client) => client.clientType))].sort();
  const statuses = [...new Set(clients.map((client) => client.status))].sort();

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const data = await apiGet<unknown>('/api/clients', controller.signal);
        if (controller.signal.aborted) return;
        if (!Array.isArray(data)) throw new Error('Unexpected clients response');
        setClients(data);
        setLoading(false);
      } catch (error) {
        if (controller.signal.aborted) return;
        const status = isApiError(error) ? error.status : null;
        setError(status === 401 ? 'Sign in to view clients.'
          : status === 403 ? 'You do not have access to clients.'
          : 'Could not load clients.');
        setLoading(false);
      }
    })();
    return () => controller.abort();
  }, []);

  function toggleColumn(column: string) {
    setVisibleColumns((prev) => {
      const next = new Set(prev);
      if (next.has(column)) next.delete(column); else next.add(column);
      return next;
    });
  }

  const colVisible = (name: string) => visibleColumns.has(name);
  const visibleColumnCount = ALL_COLUMNS.filter(colVisible).length + 1;

  return (
    <>
      <div className="shell-heading clients-page-heading">
        <div>
          <h1 id="clients-title">Clients</h1>
          <p className="shell-heading-description">Client register</p>
        </div>
        <div className="panel-actions">
          {!loading && !error && <button type="button" className="button-primary" onClick={() => setShowPreview(true)}>Add Client</button>}
          {!loading && !error && <button type="button" className="button-secondary" onClick={() => setShowGroupPreview(true)}>Add Group</button>}
        </div>
      </div>
      <section className="shell-panel clients-panel" aria-labelledby="clients-title">
        {!loading && !error && (
          <div className="clients-filters">
            <label className="clients-search">Search clients
              <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setSelectedClientId(null); setPage(1); }} />
            </label>
            <label>Type
              <select value={type} onChange={(event) => { setType(event.target.value); setSelectedClientId(null); setPage(1); }}>
                <option value="">All types</option>
                {types.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
            <label>Status
              <select value={status} onChange={(event) => { setStatus(event.target.value); setSelectedClientId(null); setPage(1); }}>
                <option value="">All statuses</option>
                {statuses.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
            <div className="clients-filter-actions">
              <button type="button" className="clients-clear-filters" onClick={() => { setSearch(''); setType(''); setStatus(''); setSelectedClientId(null); setPage(1); }}>Clear filters</button>
              <button type="button" className="button-secondary clients-columns-toggle" onClick={() => setShowColumnMenu((v) => !v)} aria-label="Show or hide columns" aria-expanded={showColumnMenu} title="Columns">
                <TableColumnsSplit size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
        {showColumnMenu && !loading && !error && (
          <fieldset className="clients-column-menu">
            <legend>Visible table columns</legend>
            {ALL_COLUMNS.map((column) => (
              <label key={column} className="clients-column-option">
                <input type="checkbox" checked={visibleColumns.has(column)} onChange={() => toggleColumn(column)} />
                {column}
              </label>
            ))}
          </fieldset>
        )}
        <div className="grid-wrap">
          <table className="data-grid">
              <thead>
                <tr>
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
                {visibleRows.map((c) => {
                  const actions: RowAction[] = [
                    { ariaLabel: `Open full profile for ${c.fullName}`, label: 'Open full profile', onSelect: () => setDetailClientId(c.id) },
                    { ariaLabel: `Edit ${c.fullName}`, label: 'Edit', onSelect: () => {} },
                  ];
                  return (
                    <tr key={c.id} className={`client-row-clickable${selectedClientId === c.id ? ' is-selected' : ''}`} aria-selected={selectedClientId === c.id} onClick={() => setSelectedClientId(c.id)} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedClientId(c.id); } }}>
                      {colVisible('Member ID') && <td>Not displayed</td>}
                      {colVisible('Full name') && <td>{c.fullName}</td>}
                      {colVisible('Reference number') && <td>{c.referenceNo}</td>}
                      {colVisible('National ID') && <td>Not displayed</td>}
                      {colVisible('Type') && <td>{c.clientType}</td>}
                      {colVisible('Phone number') && <td>{c.phone ?? '—'}</td>}
                      {colVisible('Email address') && <td>{c.email ?? '—'}</td>}
                      {colVisible('Status') && <td>{c.status}</td>}
                      {colVisible('KYC status') && <td>Not displayed</td>}
                      {colVisible('Date of joining') && <td>Not displayed</td>}
                      {colVisible('Group name') && <td>Not displayed</td>}
                      <td onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}><RowActionsMenu ariaLabel={`Actions for ${c.fullName}`} items={actions} /></td>
                    </tr>
                  );
                })}
              </tbody>
          </table>
          {pagination}
        </div>
        {selectedClient && (
          <section className="clients-selection" aria-labelledby="clients-selection-title" aria-live="polite">
            <div className="clients-selection-header">
              <div>
                <p>Selected client</p>
                <h2 id="clients-selection-title">{selectedClient.fullName}</h2>
              </div>
              <button type="button" className="button-secondary" onClick={() => setDetailClientId(selectedClient.id)}>
                Open full profile <ArrowUpRight size={15} aria-hidden="true" />
              </button>
            </div>
            <div className="clients-selection-details">
              <section aria-label="Membership details">
                <h3>Membership details</h3>
                <dl>
                  <dt>Reference number</dt><dd>{selectedClient.referenceNo || '—'}</dd>
                  <dt>Client type</dt><dd>{selectedClient.clientType}</dd>
                  <dt>Status</dt><dd><span className="client-status">{selectedClient.status}</span></dd>
                </dl>
              </section>
              <section aria-label="Contact details">
                <h3>Contact details</h3>
                <dl>
                  <dt>Phone number</dt><dd>{selectedClient.phone ?? '—'}</dd>
                  <dt>Email address</dt><dd>{selectedClient.email ?? '—'}</dd>
                </dl>
              </section>
            </div>
          </section>
        )}
      </section>
      {showPreview && <ClientPreviewDialog onClose={() => setShowPreview(false)} />}
      {showGroupPreview && <GroupPreviewDialog onClose={() => setShowGroupPreview(false)} />}
      {detailClientId && <ClientDetailDialog clientId={detailClientId} onClose={() => setDetailClientId(null)} />}
    </>
  );
}
