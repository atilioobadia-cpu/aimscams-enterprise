import { useCallback, useEffect, useRef, useState } from 'react';
import { PageHeader } from '../ui/PageHeader';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import './branches.css';

type Status = {
  databaseReachable: boolean;
  databaseLatencyMs: number;
  recentAccrualFailures: number;
  recentAccrualBlocked: number;
  backupStale: boolean;
  backupStatusMessage: string | null;
  checkedAtUtc: string;
};

export default function MonitoringPage() {
  const [status, setStatus] = useState<Status | null>(null);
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
      const res = await fetch('/api/monitoring/status', { credentials: 'include', signal: controller.signal });
      if (res.status === 403) { setForbidden(true); setLoading(false); return; }
      if (!res.ok) { setError('Could not load monitoring status.'); setLoading(false); return; }
      setStatus(await res.json());
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') setError('Could not load monitoring status.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); return () => controllerRef.current?.abort(); }, [load]);

  if (loading) return <LoadingState />;
  if (forbidden) return <ForbiddenState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="page">
      <PageHeader title="Operational monitoring" />
      <div className="card" style={{ padding: '1rem' }}>
        <p><strong>Database reachable:</strong> {status?.databaseReachable ? 'Yes' : 'No'}</p>
        <p><strong>Database latency (ms):</strong> {status?.databaseLatencyMs}</p>
        <p><strong>Recent accrual failures (24h):</strong> {status?.recentAccrualFailures}</p>
        <p><strong>Recent blocked accrual runs (24h):</strong> {status?.recentAccrualBlocked}</p>
        <p><strong>Backup stale:</strong> {status?.backupStale ? 'Yes' : 'No'}</p>
        <p><strong>Backup status:</strong> {status?.backupStatusMessage}</p>
        <p><strong>Checked at (UTC):</strong> {status?.checkedAtUtc}</p>
        <button type="button" onClick={load}>Refresh</button>
      </div>
    </div>
  );
}
