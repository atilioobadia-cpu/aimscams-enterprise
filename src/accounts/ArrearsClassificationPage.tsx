import { useCallback, useEffect, useRef, useState } from 'react';
import { apiGet, apiSend, isApiError } from '../api/client';
import { PageHeader } from '../ui/PageHeader';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { RecordDetailModal } from '../ui/RecordDetailModal';
import { clickableRowProps } from '../ui/rowClick';
import { formatDate, formatDateTime } from '../ui/format';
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
  const [viewing, setViewing] = useState<Classification | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    const c = new AbortController();
    controllerRef.current = c;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const data = await apiGet<Classification[] | { items?: Classification[] }>('/api/accounting/arrears-classification/history', c.signal);
      setRecords(Array.isArray(data) ? data : (data?.items ?? []));
    } catch (e) {
      if (c.signal.aborted) return;
      if (isApiError(e) && e.status === 403) { setForbidden(true); return; }
      setError('Could not load classification history.');
    } finally { if (!c.signal.aborted) setLoading(false); }
  }, []);

  useEffect(() => { load(); return () => controllerRef.current?.abort(); }, [load]);

  const classify = async () => {
    const ok = await notify.confirm({ title: 'Run arrears classification?', message: 'This will classify loans into arrears buckets.', destructive: false });
    if (!ok) return;
    setClassifying(true);
    try {
      const data = await apiSend<{ count?: number }>('POST', '/api/accounting/arrears-classification/run');
      show(`Classified ${data?.count ?? 0} loans.`, 'success');
      await load();
    } catch (e) {
      show(isApiError(e) ? e.message : 'Classification failed.', 'error');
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
            <tr key={r.id} {...clickableRowProps(() => setViewing(r))}><td>{formatDate(r.asOfDate)}</td><td>{r.loanAccountId}</td><td>{r.overdueDays}</td><td>{r.classification}</td><td>{formatDateTime(r.classifiedAt)}</td></tr>
          ))}</tbody>
        </table>
      )}
      <RecordDetailModal
        open={viewing !== null}
        title="Arrears classification details"
        onClose={() => setViewing(null)}
        sections={viewing ? [{
          title: 'Classification record',
          fields: [
            { label: 'As-of date', value: formatDate(viewing.asOfDate) },
            { label: 'Loan account ID', value: viewing.loanAccountId },
            { label: 'Overdue days', value: String(viewing.overdueDays) },
            { label: 'Classification', value: viewing.classification },
            { label: 'Classified at', value: formatDateTime(viewing.classifiedAt) },
          ],
        }] : []}
      />
    </div>
  );
}