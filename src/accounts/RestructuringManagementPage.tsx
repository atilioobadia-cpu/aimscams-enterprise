import { useCallback, useEffect, useRef, useState } from 'react';
import { PageHeader } from '../ui/PageHeader';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { notify } from '../ui/notify';
import '../settings/branches.css';

type Restructuring = { id: string; loanAccountId: string; status: string; reason: string; originalTenure: number; newTenure: number; createdAt: string; error: string | null };

export default function RestructuringManagementPage() {
  const show = (text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    if (tone === 'success') notify.success({ title: 'Success', message: text });
    else if (tone === 'error') notify.error({ title: 'Error', message: text });
    else notify.info({ title: 'Info', message: text });
  };
  const [records, setRecords] = useState<Restructuring[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    const c = new AbortController();
    controllerRef.current = c;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const res = await fetch('/api/loans/restructuring/history', { credentials: 'include', signal: c.signal });
      if (res.status === 403) { setForbidden(true); setLoading(false); return; }
      if (!res.ok) { setError('Could not load restructuring history.'); setLoading(false); return; }
      const data = await res.json();
      setRecords(Array.isArray(data) ? data : (data.items ?? []));
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') setError('Could not load restructuring history.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); return () => controllerRef.current?.abort(); }, [load]);

  const approve = async (id: string) => {
    const ok = await notify.confirm({ title: 'Approve this restructuring?', message: `Restructuring ${id}.`, destructive: false });
    if (!ok) return;
    try {
      const res = await fetch(`/api/loans/restructuring/${id}/approve`, { method: 'POST', credentials: 'include' });
      if (!res.ok) { const b = await res.json().catch(() => ({})); show(b?.error ?? 'Failed.', 'error'); return; }
      const data = await res.json();
      show(data?.message ?? 'Approved.', 'success');
      await load();
    } catch { show('Failed.', 'error'); }
  };

  if (loading) return <LoadingState />;
  if (forbidden) return <ForbiddenState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="page">
      <PageHeader title="Loan restructuring management" />
      {records.length === 0 ? <p>No restructuring records.</p> : (
        <table>
          <thead><tr><th>Loan</th><th>Status</th><th>Original tenure</th><th>New tenure</th><th>Reason</th><th>Created</th><th>Actions</th></tr></thead>
          <tbody>{records.map(r => (
            <tr key={r.id}><td>{r.loanAccountId}</td><td>{r.status}</td><td>{r.originalTenure}</td><td>{r.newTenure}</td><td>{r.reason}</td><td>{r.createdAt}</td>
              <td>{r.status === 'Pending' && <button type="button" onClick={() => approve(r.id)}>Approve</button>}</td></tr>
          ))}</tbody>
        </table>
      )}
    </div>
  );
}