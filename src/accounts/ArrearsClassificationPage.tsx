import { useCallback, useEffect, useRef, useState } from 'react';
import { PageHeader } from '../ui/PageHeader';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { notify } from '../ui/notify';
import '../settings/branches.css';

type Classification = { id: string; loanAccountId: string; asOfDate: string; overdueDays: number; classification: string; classifiedAt: string };

export default function ArrearsClassificationPage() {
  const show = (text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    if (tone === 'success') notify.success({ title: 'Success', message: text });
    else if (tone === 'error') notify.error({ title: 'Error', message: text });
    else notify.info({ title: 'Info', message: text });
  };
  const [records, setRecords] = useState<Classification[]>([]);
  const [loading, setLoading] = useState(true);
  const [classifying, setClassifying] = useState(false);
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
      const res = await fetch('/api/accounting/arrears-classification/history', { credentials: 'include', signal: c.signal });
      if (res.status === 403) { setForbidden(true); setLoading(false); return; }
      if (!res.ok) { setError('Could not load classification history.'); setLoading(false); return; }
      const data = await res.json();
      setRecords(Array.isArray(data) ? data : (data.items ?? []));
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') setError('Could not load classification history.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); return () => controllerRef.current?.abort(); }, [load]);

  const classify = async () => {
    const ok = await notify.confirm({ title: 'Run arrears classification?', message: 'This will classify loans into arrears buckets.', destructive: false });
    if (!ok) return;
    setClassifying(true);
    try {
      const res = await fetch('/api/accounting/arrears-classification/run', { method: 'POST', credentials: 'include' });
      if (!res.ok) { const b = await res.json().catch(() => ({})); show(b?.error ?? 'Classification failed.', 'error'); return; }
      const data = await res.json();
      show(`Classified ${data.count ?? 0} loans.`, 'success');
      await load();
    } finally { setClassifying(false); }
  };

  if (loading) return <LoadingState />;
  if (forbidden) return <ForbiddenState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="page">
      <PageHeader title="Arrears classification" />
      <button type="button" onClick={classify} disabled={classifying}>{classifying ? 'Classifying...' : 'Run classification'}</button>
      {records.length === 0 ? <p style={{ marginTop: '1rem' }}>No classification records.</p> : (
        <table style={{ marginTop: '1rem' }}>
          <thead><tr><th>Date</th><th>Loan</th><th>Overdue days</th><th>Classification</th><th>Classified at</th></tr></thead>
          <tbody>{records.map(r => (
            <tr key={r.id}><td>{r.asOfDate}</td><td>{r.loanAccountId}</td><td>{r.overdueDays}</td><td>{r.classification}</td><td>{r.classifiedAt}</td></tr>
          ))}</tbody>
        </table>
      )}
    </div>
  );
}