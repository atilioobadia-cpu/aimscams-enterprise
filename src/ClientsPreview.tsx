import { useEffect, useState } from 'react';
import './clients-preview.css';
import { apiGet, isApiError } from './api/client';
import { usePagedRows } from './ui/Pagination';
import ClientPreviewDialog from './ClientPreviewDialog';
import GroupPreviewDialog from './GroupPreviewDialog';

type Client = {
  id: string;
  fullName: string;
  clientType: string;
  status: string;
  referenceNo: string;
  phone: string | null;
  email: string | null;
};

export default function ClientsPreview() {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [status, setStatus] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const [showGroupPreview, setShowGroupPreview] = useState(false);
  const query = search.trim().toLocaleLowerCase();
  const filteredClients = clients.filter((client) => {
    const matchesSearch = [client.fullName, client.referenceNo, client.phone, client.email]
      .some((value) => value?.toLocaleLowerCase().includes(query));
    return matchesSearch && (!type || client.clientType === type) && (!status || client.status === status);
  });
  const { visibleRows, pagination, setPage } = usePagedRows(filteredClients, 'Clients', 'clients');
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

  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>Clients</h1>
        </div>
      </div>
      <section className="shell-panel" aria-labelledby="clients-title">
        <div className="shell-panel-header">
          <h2 id="clients-title">Clients register</h2>
          {!loading && !error && <button type="button" className="button-primary" onClick={() => setShowPreview(true)}>Add Client</button>}
          {!loading && !error && <button type="button" className="button-primary" onClick={() => setShowGroupPreview(true)}>Add Group</button>}
        </div>
        {!loading && !error && (
          <div className="clients-filters">
            <label>Search loaded clients
              <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
            </label>
            <label>Type
              <select value={type} onChange={(event) => { setType(event.target.value); setPage(1); }}>
                <option value="">All types</option>
                {types.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
            <label>Status
              <select value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
                <option value="">All statuses</option>
                {statuses.map((value) => <option key={value} value={value}>{value}</option>)}
              </select>
            </label>
            <button type="button" onClick={() => { setSearch(''); setType(''); setStatus(''); setPage(1); }}>Clear filters</button>
          </div>
        )}
        {loading && <p className="clients-state" role="status">Loading clients…</p>}
        {error && <p className="clients-state" role="alert">{error}</p>}
        {!loading && !error && clients.length === 0 && <p className="clients-state">No clients found.</p>}
        {!loading && !error && clients.length > 0 && filteredClients.length === 0 && <p className="clients-state" role="status">No clients match the filters.</p>}
        {!loading && !error && filteredClients.length > 0 && (
          <div className="grid-wrap">
            <table className="data-grid">
              <thead>
                <tr>
                  <th scope="col">Member ID</th><th scope="col">Full name</th><th scope="col">Reference number</th><th scope="col">National ID</th><th scope="col">Type</th><th scope="col">Phone number</th><th scope="col">Email address</th><th scope="col">Status</th><th scope="col">KYC status</th><th scope="col">Date of joining</th><th scope="col">Group name</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((c) => (
                  <tr key={c.id}>
                    <td>Not displayed</td><td>{c.fullName}</td><td>{c.referenceNo}</td><td>Not displayed</td><td>{c.clientType}</td><td>{c.phone ?? '—'}</td><td>{c.email ?? '—'}</td><td>{c.status}</td><td>Not displayed</td><td>Not displayed</td><td>Not displayed</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {pagination}
          </div>
        )}
      </section>
      {showPreview && <ClientPreviewDialog onClose={() => setShowPreview(false)} />}
      {showGroupPreview && <GroupPreviewDialog onClose={() => setShowGroupPreview(false)} />}
    </>
  );
}
