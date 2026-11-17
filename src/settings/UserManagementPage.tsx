import { useCallback, useEffect, useRef, useState } from 'react';
import { PageHeader } from '../ui/PageHeader';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import './branches.css';

type UserView = {
  id: string;
  email: string;
  fullName: string | null;
  countryCode: string | null;
  phoneNumber: string | null;
  isActive: boolean;
  roleNames: string[];
};

export default function UserManagementPage() {
  const [users, setUsers] = useState<UserView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    setLoading(true);
    setError(null);
    setForbidden(false);

    try {
      const res = await fetch('/api/settings/users', { credentials: 'include', signal: controller.signal });
      if (!res.ok) {
        if (res.status === 403) setForbidden(true);
        else setError('Could not load users.');
        return;
      }
      const data = await res.json();
      if (controller.signal.aborted) return;
      setUsers(data);
    } catch {
      if (controller.signal.aborted) return;
      setError('Could not load users.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    return () => controllerRef.current?.abort();
  }, [load]);

  return (
    <>
      <PageHeader title="Users" trail={[{ label: 'Settings' }, { label: 'Users' }]} />
      <section className="shell-panel" aria-label="User management">
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 'var(--space-3)' }}>
          <button type="button" className="button-primary" disabled title="User creation not yet available in Enterprise.">
            New user
          </button>
        </div>

        {forbidden ? (
          <ForbiddenState message="Your role cannot view users. Ask an administrator for the user view permission." />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : loading ? (
          <LoadingState label="Loading users…" />
        ) : users.length === 0 ? (
          <EmptyState title="No users." description="No staff users are configured for this institution." />
        ) : (
          <div className="branch-table-wrap">
            <table className="branch-table">
              <caption className="visually-hidden">Staff users</caption>
              <thead>
                <tr>
                  <th scope="col">Email address</th>
                  <th scope="col">Full name</th>
                  <th scope="col">Phone number</th>
                  <th scope="col">Status</th>
                  <th scope="col">Roles</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <th scope="row">{u.email}</th>
                    <td>{u.fullName || 'N/A'}</td>
                    <td>{u.phoneNumber || 'N/A'}</td>
                    <td>{u.isActive ? 'Active' : 'Inactive'}</td>
                    <td>{u.roleNames.join(', ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="branch-row-count" role="status">
              {users.length} {users.length === 1 ? 'user' : 'users'}
            </p>
          </div>
        )}
      </section>
    </>
  );
}