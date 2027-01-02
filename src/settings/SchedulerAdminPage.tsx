import { useCallback, useEffect, useRef, useState } from 'react';
import { Play } from 'lucide-react';
import { apiGet, apiSend, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { PageHeader } from '../ui/PageHeader';
import { RecordDetailModal } from '../ui/RecordDetailModal';
import { clickableRowProps } from '../ui/rowClick';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { notify } from '../ui/notify';
import './branches.css';

type CobStepRow = {
  id: string;
  stepOrder: number;
  stepName: string;
  status: string;
  itemsProcessed: number;
  summary: string | null;
  error: string | null;
};

type CobStatus = {
  currentBusinessDate: string;
  cobStatus: string;
  lastCobCompletedAt: string | null;
  latestRun: {
    id: string;
    businessDate: string;
    status: string;
    error: string | null;
    startedAt: string;
    completedAt: string | null;
  } | null;
  latestSteps: CobStepRow[];
};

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
  const [cob, setCob] = useState<CobStatus | null>(null);
  const [cobRunning, setCobRunning] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [viewingStep, setViewingStep] = useState<CobStepRow | null>(null);
  const [viewingRun, setViewingRun] = useState<RunHistory | null>(null);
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

      const cobStatus = await apiGet<CobStatus>('/api/accounting/cob/status', controller.signal).catch(() => null);
      if (!controller.signal.aborted) setCob(cobStatus);
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') setError('Could not load scheduler status.');
    } finally {
      setLoading(false);
    }
  }, []);

  async function runCob() {
    setCobRunning(true);
    try {
      await apiSend('POST', '/api/accounting/cob/run', {});
      notify.success({ title: 'Close-of-Business completed', message: 'All COB steps finished and the business date advanced.' });
      await load();
    } catch (cause) {
      const message = isApiError(cause) ? cause.message : 'Close-of-Business run failed. Review the failed step and resume.';
      notify.error({ title: 'COB run failed', message });
      await load();
    } finally {
      setCobRunning(false);
    }
  }

  useEffect(() => { load(); return () => controllerRef.current?.abort(); }, [load]);

  if (loading) return <LoadingState />;
  if (forbidden) return <ForbiddenState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="page">
      <PageHeader title="Accrual scheduler administration" />
      <div className="card" style={{ padding: '1rem', marginBottom: '1rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          <h3>Close-of-Business (COB) &amp; Business Date</h3>
          <ActionButton type="button" icon={<Play size={14} />} className="button-primary" disabled={cobRunning} onClick={() => { void runCob(); }}>
            {cobRunning ? 'Running COB…' : cob?.cobStatus === 'FAILED' ? 'Resume Failed COB' : 'Run COB'}
          </ActionButton>
        </div>
        <p><strong>Current business date:</strong> {cob?.currentBusinessDate ?? '—'}</p>
        <p><strong>COB status:</strong> {cob?.cobStatus ?? 'IDLE'}</p>
        <p><strong>Last completed:</strong> {cob?.lastCobCompletedAt ?? '—'}</p>
        {cob?.latestRun?.error && <p style={{ color: 'red' }}><strong>Error:</strong> {cob.latestRun.error}</p>}
        {cob?.latestSteps && cob.latestSteps.length > 0 && (
          <div className="table-scroll" style={{ marginTop: '0.75rem' }}>
            <table>
              <thead><tr><th>#</th><th>Step</th><th>Status</th><th>Items</th><th>Summary</th><th>Error</th></tr></thead>
              <tbody>
                {cob.latestSteps.map((step) => (
                  <tr key={step.id} {...clickableRowProps(() => setViewingStep(step))}>
                    <td>{step.stepOrder}</td>
                    <td>{step.stepName}</td>
                    <td>{step.status}</td>
                    <td>{step.itemsProcessed}</td>
                    <td>{step.summary ?? ''}</td>
                    <td>{step.error ?? ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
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
          <p><strong>Accrued (TZS):</strong> {(status.lastRun.accruedMinorUnits / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
          {status.lastRun.error && <p style={{ color: 'red' }}><strong>Error:</strong> {status.lastRun.error}</p>}
        </div>
      )}

      <div className="card" style={{ padding: '1rem' }}>
        <h3>Execution history</h3>
        {history.length === 0 ? <EmptyState title="No runs yet." /> : (
          <table>
            <thead><tr><th>Date</th><th>Status</th><th>Processed</th><th>Accrued</th><th>Skipped</th><th>Failed</th><th>Accrued (TZS)</th><th>Source</th><th>Error</th></tr></thead>
            <tbody>
              {history.map(h => (
                <tr key={h.id} {...clickableRowProps(() => setViewingRun(h))}>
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
      <RecordDetailModal
        open={viewingStep !== null}
        title={viewingStep ? `COB Step ${viewingStep.stepOrder}: ${viewingStep.stepName}` : 'COB step details'}
        onClose={() => setViewingStep(null)}
        sections={viewingStep ? [{
          title: 'Step execution',
          fields: [
            { label: 'Order', value: String(viewingStep.stepOrder) },
            { label: 'Step name', value: viewingStep.stepName },
            { label: 'Status', value: viewingStep.status },
            { label: 'Items processed', value: String(viewingStep.itemsProcessed) },
            { label: 'Summary', value: viewingStep.summary || '—', wide: true },
            ...(viewingStep.error ? [{ label: 'Error', value: viewingStep.error, wide: true }] : []),
          ],
        }] : []}
      />
      <RecordDetailModal
        open={viewingRun !== null}
        title={viewingRun ? `Accrual run ${viewingRun.asOfDate}` : 'Accrual run details'}
        onClose={() => setViewingRun(null)}
        sections={viewingRun ? [{
          title: 'Execution summary',
          fields: [
            { label: 'As-of date', value: viewingRun.asOfDate },
            { label: 'Status', value: viewingRun.status },
            { label: 'Trigger source', value: viewingRun.triggerSource },
            { label: 'Started at', value: viewingRun.startedAt },
            { label: 'Completed at', value: viewingRun.completedAt || '—' },
            { label: 'Loans processed', value: String(viewingRun.loansProcessed) },
            { label: 'Loans accrued', value: String(viewingRun.loansAccrued) },
            { label: 'Loans skipped', value: String(viewingRun.loansSkipped) },
            { label: 'Loans failed', value: String(viewingRun.loansFailed) },
            { label: 'Accrued (TZS)', value: (viewingRun.accruedMinorUnits / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) },
            ...(viewingRun.error ? [{ label: 'Error', value: viewingRun.error, wide: true }] : []),
          ],
        }] : []}
      />
    </div>
  );
}
