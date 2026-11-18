import { useEffect, useState } from 'react';
import './clients-preview.css';
import { apiGet, isApiError } from './api/client';
import { usePagedRows } from './ui/Pagination';
import { Link } from './routing/router';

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
  const { visibleRows, pagination } = usePagedRows(clients, 'Clients', 'clients');

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const data = await apiGet<unknown>('/api/clients', controller.signal);
        if (controller.signal.aborted) return;
        setClients(Array.isArray(data) ? data : []);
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
      <nav className="shell-breadcrumb" aria-label="Breadcrumb">
        <Link to="/dashboard">Home</Link>
        <span aria-hidden="true">&gt;</span>
        <span className="shell-breadcrumb-current">Clients</span>
      </nav>
      <div className="shell-heading">
        <div>
          <p>Client management</p>
          <h1>Clients</h1>
        </div>
      </div>
      <section className="shell-panel" aria-labelledby="clients-title">
        <div className="shell-panel-header">
          <h2 id="clients-title">Clients register</h2>
        </div>
        {loading && <p>Loading clients…</p>}
        {error && <p role="alert">{error}</p>}
        {!loading && !error && clients.length === 0 && <p>No clients found.</p>}
        {!loading && !error && clients.length > 0 && (
          <div className="grid-wrap">
            <table className="data-grid">
              <thead>
                <tr>
                  <th>Full name</th><th>Type</th><th>Status</th><th>Reference</th><th>Phone</th><th>Email</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((c) => (
                  <tr key={c.id}>
                    <td>{c.fullName}</td><td>{c.clientType}</td><td>{c.status}</td><td>{c.referenceNo}</td><td>{c.phone ?? '—'}</td><td>{c.email ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {pagination}
          </div>
        )}
      </section>
    </>
  );
}
