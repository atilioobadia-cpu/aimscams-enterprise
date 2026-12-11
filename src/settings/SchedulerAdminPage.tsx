import { useCallback, useEffect, useRef, useState } from 'react';
import { PageHeader } from '../ui/PageHeader';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import './branches.css';

type SchedulerStatus = {
  enabled: boolean;
  timeZoneId: string;
  runAtLocalTime: string;
  maxRetries: number;
  retryDelaySeconds: number;
  runOnStartupIfMissed: boolean;
  configError: string | null;
  lastRun: {
    id: string;
    asOfDate: string;
    startedAt: string;
    completedAt: string | null;
    status: string;
    loansProcessed: number;
    loansAccrued: number;
    loansSkipped: number;
    loansFailed: number;
    accruedMinorUnits: number;
    error: string | null;
    triggerSource: string;
  } | null;
  nextRunUtc: string | null;
};

type RunHistory = {
  id: string;
  asOfDate: string;
  startedAt: string;
  completedAt: string | null;
  status: string;
  loansProcessed: number;
  loansAccrued: number;
  loansSkipped: number;
  loansFailed: number;
  accruedMinorUnits: number;
  error: string | null;
  triggerSource: string;
  detailsJson?: string;
};

export default function SchedulerAdminPage() {
  const [status, setStatus] = useState<SchedulerStatus | null>(null);
  const [history, setHistory] = useState<RunHistory[]>([]);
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
      const statusRes = await fetch('/api/accounting/interest-accrual/scheduler', { credentials: 'include', signal: controller.signal });
      if (statusRes.status === 403) { setForbidden(true); setLoading(false); return; }
      if (!statusRes.ok) { setError('Could not load scheduler status.'); setLoading(false); return; }
      setStatus(await statusRes.json());

      const historyRes = await fetch('/api/accounting/interest-accrual/history', { credentials: 'include', signal: controller.signal });
      if (historyRes.ok) {
        const h = await historyRes.json();
        setHistory(Array.isArray(h) ? h : []);
      }
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') setError('Could not load scheduler status.');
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
      <PageHeader title="Accrual scheduler administration" />
      <div className="card" style={{ padding: '1rem', marginBottom: '1rem' }}>
        <h3>Status</h3>
        <p><strong>Enabled:</strong> {status?.enabled ? 'Yes' : 'No (disabled by default)'}</p>
        <p><strong>Timezone:</strong> {status?.timeZoneId}</p>
        <p><strong>Run at (local):</strong> {status?.runAtLocalTime}</p>
        <p><strong>Max retries:</strong> {status?.maxRetries}</p>
        <p><strong>Retry delay (s):</strong> {status?.retryDelaySeconds}</p>
        <p><strong>Catch-up on missed:</strong> {status?.runOnStartupIfMissed ? 'Yes' : 'No'}</p>
        {status?.configError && <p style={{ color: 'red' }}><strong>Config error:</strong> {status.configError}</p>}
        <p><strong>Next run (UTC):</strong> {status?.nextRunUtc ?? 'n/a'}</p>
      </div>

      {status?.lastRun && (
        <div className="card" style={{ padding: '1rem', marginBottom: '1rem' }}>
          <h3>Last execution</h3>
          <p><strong>Status:</strong> {status.lastRun.status}</p>
          <p><strong>As of:</strong> {status.lastRun.asOfDate}</p>
          <p><strong>Started:</strong> {status.lastRun.startedAt}</p>
          <p><strong>Completed:</strong> {status.lastRun.completedAt ?? '—'}</p>
          <p><strong>Processed/Accrued/Skipped/Failed:</strong> {status.lastRun.loansProcessed}/{status.lastRun.loansAccrued}/{status.lastRun.loansSkipped}/{status.lastRun.loansFailed}</p>
          <p><strong>Accrued minor units:</strong> {status.lastRun.accruedMinorUnits}</p>
          {status.lastRun.error && <p style={{ color: 'red' }}><strong>Error:</strong> {status.lastRun.error}</p>}
        </div>
      )}

      <div className="card" style={{ padding: '1rem' }}>
        <h3>Execution history</h3>
        {history.length === 0 ? <EmptyState title="No runs yet." /> : (
          <table>
            <thead><tr><th>Date</th><th>Status</th><th>Processed</th><th>Accrued</th><th>Skipped</th><th>Failed</th><th>Minor units</th><th>Source</th><th>Error</th></tr></thead>
            <tbody>
              {history.map(h => (
                <tr key={h.id}>
                  <td>{h.asOfDate}</td>
                  <td>{h.status}</td>
                  <td>{h.loansProcessed}</td>
                  <td>{h.loansAccrued}</td>
                  <td>{h.loansSkipped}</td>
                  <td>{h.loansFailed}</td>
                  <td>{h.accruedMinorUnits}</td>
                  <td>{h.triggerSource}</td>
                  <td>{h.error ?? ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
