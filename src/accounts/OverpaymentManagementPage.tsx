import { useCallback, useEffect, useRef, useState } from 'react';
import { PageHeader } from '../ui/PageHeader';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { notify } from '../ui/notify';
import '../settings/branches.css';

type Overpayment = { id: string; loanAccountId: string; amountMinorUnits: number; currency: string; status: string; createdAt: string; resolution: string | null };

export default function OverpaymentManagementPage() {
  const show = (text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    if (tone === 'success') notify.success({ title: 'Success', message: text });
    else if (tone === 'error') notify.error({ title: 'Error', message: text });
    else notify.info({ title: 'Info', message: text });
  };
  const [records, setRecords] = useState<Overpayment[]>([]);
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
      const res = await fetch('/api/transactions/overpayments/pending', { credentials: 'include', signal: c.signal });
      if (res.status === 403) { setForbidden(true); setLoading(false); return; }
      if (!res.ok) { setError('Could not load overpayments.'); setLoading(false); return; }
      const data = await res.json();
      setRecords(Array.isArray(data) ? data : (data.items ?? []));
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') setError('Could not load overpayments.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); return () => controllerRef.current?.abort(); }, [load]);

  const resolve = async (id: string, resolution: string) => {
    const ok = await notify.confirm({ title: 'Resolve this overpayment?', message: `Overpayment ${id}.`, destructive: false });
    if (!ok) return;
    try {
      const res = await fetch(`/api/transactions/overpayments/${id}/resolve?resolution=${resolution}`, { method: 'POST', credentials: 'include' });
      if (!res.ok) { const b = await res.json().catch(() => ({})); show(b?.error ?? 'Failed.', 'error'); return; }
      show('Overpayment resolved.', 'success');
      await load();
    } catch { show('Failed.', 'error'); }
  };

  if (loading) return <LoadingState />;
  if (forbidden) return <ForbiddenState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="page">
      <PageHeader title="Overpayment management" />
      {records.length === 0 ? <p>No pending overpayments.</p> : (
        <table>
          <thead><tr><th>Loan</th><th>Amount</th><th>Currency</th><th>Status</th><th>Created</th><th>Actions</th></tr></thead>
          <tbody>{records.map(r => (
            <tr key={r.id}><td>{r.loanAccountId}</td><td>{(r.amountMinorUnits / 100).toFixed(2)}</td><td>{r.currency}</td><td>{r.status}</td><td>{r.createdAt}</td>
              <td><button type="button" onClick={() => resolve(r.id, 'Refund')}>Refund</button></td></tr>
          ))}</tbody>
        </table>
      )}
    </div>
  );
}