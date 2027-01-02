import { useCallback, useEffect, useRef, useState } from 'react';
import { apiGet, apiSend, isApiError } from '../api/client';
import { formatDateTime } from '../ui/format';
import { PageHeader } from '../ui/PageHeader';
import { usePagedRows } from '../ui/Pagination';
import { RecordDetailModal } from '../ui/RecordDetailModal';
import { clickableRowProps } from '../ui/rowClick';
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
  const [viewing, setViewing] = useState<Restructuring | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const { visibleRows, pagination, page, pageSize } = usePagedRows(records, 'Restructuring', 'records');

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    const c = new AbortController();
    controllerRef.current = c;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const data = await apiGet<Restructuring[] | { items?: Restructuring[] }>('/api/loans/restructuring/history', c.signal);
      setRecords(Array.isArray(data) ? data : (data?.items ?? []));
    } catch (e) {
      if (c.signal.aborted) return;
      if (isApiError(e) && e.status === 403) { setForbidden(true); return; }
      setError('Could not load restructuring history.');
    } finally { if (!c.signal.aborted) setLoading(false); }
  }, []);

  useEffect(() => { load(); return () => controllerRef.current?.abort(); }, [load]);

  const approve = async (id: string) => {
    const ok = await notify.confirm({ title: 'Approve this restructuring?', message: `Restructuring ${id}.`, destructive: false });
    if (!ok) return;
    try {
      const data = await apiSend<{ message?: string }>('POST', `/api/loans/restructuring/${encodeURIComponent(id)}/approve`);
      show(data?.message ?? 'Approved.', 'success');
      await load();
    } catch (e) {
      show(isApiError(e) ? e.message : 'Failed.', 'error');
    }
  };

  if (loading) return <LoadingState />;
  if (forbidden) return <ForbiddenState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="page">
      <PageHeader title="Loan restructuring management" />
      <div className="loan-applications-table-wrap">
        <table className="loan-applications-table">
          <thead><tr><th scope="col">S/N</th><th scope="col">Loan</th><th scope="col">Status</th><th scope="col">Original tenure</th><th scope="col">New tenure</th><th scope="col">Reason</th><th scope="col">Created</th><th scope="col">Actions</th></tr></thead>
          <tbody>
            {visibleRows.length === 0 ? (
              <tr><td colSpan={8} style={{ textAlign: 'center' }}>No restructuring records.</td></tr>
            ) : visibleRows.map((r, index) => (
              <tr key={r.id} {...clickableRowProps(() => setViewing(r))}>
                <td>{(page - 1) * pageSize + index + 1}</td>
                <td>{r.loanAccountId}</td>
                <td>{r.status}</td>
                <td>{r.originalTenure}</td>
                <td>{r.newTenure}</td>
                <td>{r.reason}</td>
                <td>{formatDateTime(r.createdAt)}</td>
                <td>{r.status === 'Pending' && <button type="button" onClick={() => approve(r.id)}>Approve</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pagination}
      <RecordDetailModal
        open={viewing !== null}
        title="Loan restructuring details"
        onClose={() => setViewing(null)}
        sections={viewing ? [{
          title: 'Restructuring request',
          fields: [
            { label: 'Loan account ID', value: viewing.loanAccountId },
            { label: 'Status', value: viewing.status },
            { label: 'Original tenure', value: String(viewing.originalTenure) },
            { label: 'New tenure', value: String(viewing.newTenure) },
            { label: 'Created at', value: formatDateTime(viewing.createdAt) },
            { label: 'Reason', value: viewing.reason || '—', wide: true },
            ...(viewing.error ? [{ label: 'Error', value: viewing.error, wide: true }] : []),
          ],
        }] : []}
      />
    </div>
  );
}