import { useCallback, useEffect, useRef, useState } from 'react';
import { apiSend, isApiError } from '../api/client';
import { formatDateTime } from '../ui/format';
import { PageHeader } from '../ui/PageHeader';
import { RecordDetailModal } from '../ui/RecordDetailModal';
import { clickableRowProps } from '../ui/rowClick';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { notify } from '../ui/notify';
import './branches.css';

type BackupRecord = {
  id: string;
  startedAt: string;
  completedAt: string | null;
  databaseName: string;
  status: string;
  filePath: string | null;
  fileSizeBytes: number | null;
  sha256: string | null;
  error: string | null;
  triggerSource: string;
};

export default function BackupHistoryPage() {
  const [records, setRecords] = useState<BackupRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [running, setRunning] = useState(false);
  const [viewing, setViewing] = useState<BackupRecord | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const res = await fetch('/api/monitoring/backup/history', { credentials: 'include', signal: controller.signal });
      if (res.status === 403) { setForbidden(true); setLoading(false); return; }
      if (!res.ok) { setError('Could not load backup history.'); setLoading(false); return; }
      const data = await res.json();
      setRecords(Array.isArray(data) ? data : []);
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') setError('Could not load backup history.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); return () => controllerRef.current?.abort(); }, [load]);

  const runBackup = async () => {
    const ok = await notify.confirm({ title: 'Run backup now?', message: 'A new backup will be created.', destructive: false });
    if (!ok) return;
    setRunning(true);
    try {
      await apiSend('POST', '/api/monitoring/backup/run');
      await load();
      notify.success({ title: 'Backup started', message: 'The new backup request was accepted.' });
    } catch (e) {
      const message = isApiError(e) ? e.message : 'Backup failed.';
      setError(message);
      notify.error({ title: 'Backup failed', message });
    } finally {
      setRunning(false);
    }
  };

  if (loading) return <LoadingState />;
  if (forbidden) return <ForbiddenState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="page">
      <PageHeader title="Backup execution history" />
      <button type="button" onClick={runBackup} disabled={running}>{running ? 'Running...' : 'Run backup now'}</button>
      {records.length === 0 ? (
        <p style={{ marginTop: '1rem' }}>No backup records yet.</p>
      ) : (
        <table style={{ marginTop: '1rem' }}>
          <thead><tr><th>Started</th><th>Status</th><th>Database</th><th>Size</th><th>Source</th><th>Error</th></tr></thead>
          <tbody>
            {records.map(r => (
              <tr key={r.id} {...clickableRowProps(() => setViewing(r))}>
                <td>{formatDateTime(r.startedAt)}</td>
                <td>{r.status}</td>
                <td>{r.databaseName}</td>
                <td>{r.fileSizeBytes ?? '—'}</td>
                <td>{r.triggerSource}</td>
                <td>{r.error ?? ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <RecordDetailModal
        open={viewing !== null}
        title="Backup execution details"
        onClose={() => setViewing(null)}
        sections={viewing ? [{
          title: 'Backup run',
          fields: [
            { label: 'Database', value: viewing.databaseName },
            { label: 'Status', value: viewing.status },
            { label: 'Trigger source', value: viewing.triggerSource },
            { label: 'Started at', value: formatDateTime(viewing.startedAt) },
            { label: 'Completed at', value: viewing.completedAt ? formatDateTime(viewing.completedAt) : '—' },
            { label: 'Size (bytes)', value: viewing.fileSizeBytes != null ? String(viewing.fileSizeBytes) : '—' },
            { label: 'File path', value: viewing.filePath || '—', wide: true },
            { label: 'SHA-256', value: viewing.sha256 || '—', wide: true },
            ...(viewing.error ? [{ label: 'Error', value: viewing.error, wide: true }] : []),
          ],
        }] : []}
      />
    </div>
  );
}
