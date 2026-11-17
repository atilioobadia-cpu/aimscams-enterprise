import { useEffect, useState } from 'react';
import ShellLayout from './ShellLayout';
import './clients-preview.css';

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

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/clients', { credentials: 'include' });
        if (cancelled) return;
        if (!res.ok) {
          setError(res.status === 401 ? 'Sign in to view clients.' : 'Could not load clients.');
          setLoading(false);
          return;
        }
        const data = await res.json();
        if (!cancelled) {
          setClients(Array.isArray(data) ? data : []);
          setLoading(false);
        }
      } catch {
        if (!cancelled) {
          setError('Could not load clients.');
          setLoading(false);
        }
      }
    })();
    return () => { cancelled = true; };
  }, []);

  return (
    <ShellLayout currentPath="/clients">
      <nav className="shell-breadcrumb" aria-label="Breadcrumb">
        <a href="/">Home</a>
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
                {clients.map((c) => (
                  <tr key={c.id}>
                    <td>{c.fullName}</td><td>{c.clientType}</td><td>{c.status}</td><td>{c.referenceNo}</td><td>{c.phone ?? '—'}</td><td>{c.email ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </ShellLayout>
  );
}
