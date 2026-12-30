import { useCallback, useEffect, useRef, useState } from 'react';
import { apiSend, isApiError } from '../api/client';
import { formatMoney } from '../ui/format';
import { PageHeader } from '../ui/PageHeader';
import { SearchableSelect } from '../ui/SearchableSelect';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { notify } from '../ui/notify';
import './branches.css';

type CoaLedger = { id: string; code: string; name: string };

type AccrualSettings = {
  configured: boolean;
  debitLedgerId: string | null;
  debitLedgerCode: string | null;
  debitLedgerName: string | null;
  systemActorUserId: string | null;
  currency: string;
  enabled: boolean;
  effectiveFrom: string | null;
};

type RunResult = {
  runId: string;
  asOfDate: string;
  loansProcessed: number;
  loansAccrued: number;
  loansSkipped: number;
  loansFailed: number;
  accruedMinorUnits: number;
  status: string;
  error: string | null;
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
};

export default function AccrualSettingsPage() {
  const show = (text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    if (tone === 'success') notify.success({ title: 'Success', message: text });
    else if (tone === 'error') notify.error({ title: 'Error', message: text });
    else notify.info({ title: 'Info', message: text });
  };
  const [settings, setSettings] = useState<AccrualSettings | null>(null);
  const [ledgers, setLedgers] = useState<CoaLedger[]>([]);
  const [debitLedgerId, setDebitLedgerId] = useState('');
  const [systemActorUserId, setSystemActorUserId] = useState('');
  const [currency, setCurrency] = useState('TZS');
  const [enabled, setEnabled] = useState(false);
  const [effectiveFrom, setEffectiveFrom] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [runDate, setRunDate] = useState(new Date().toISOString().slice(0, 10));
  const [running, setRunning] = useState(false);
  const [runResult, setRunResult] = useState<RunResult | null>(null);
  const [history, setHistory] = useState<RunHistory[]>([]);
  const controllerRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const settingsRes = await fetch('/api/accounting/interest-accrual/settings', { credentials: 'include', signal: controller.signal });
      if (settingsRes.status === 403) { setForbidden(true); setLoading(false); return; }
      if (!settingsRes.ok) { setError('Could not load accrual settings.'); setLoading(false); return; }
      const s: AccrualSettings = await settingsRes.json();
      setSettings(s);
      setDebitLedgerId(s.debitLedgerId ?? '');
      setSystemActorUserId(s.systemActorUserId ?? '');
      setCurrency(s.currency || 'TZS');
      setEnabled(s.enabled);
      setEffectiveFrom(s.effectiveFrom ?? '');

      const ledgersRes = await fetch('/api/accounting/ledgers', { credentials: 'include', signal: controller.signal });
      if (ledgersRes.ok) {
        const data = await ledgersRes.json();
        setLedgers(Array.isArray(data) ? data : (data.items ?? []));
      }

      const historyRes = await fetch('/api/accounting/interest-accrual/history', { credentials: 'include', signal: controller.signal });
      if (historyRes.ok) {
        const h = await historyRes.json();
        setHistory(Array.isArray(h) ? h : []);
      }
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') setError('Could not load accrual settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); return () => controllerRef.current?.abort(); }, [load]);

  const save = async () => {
    const ok = await notify.confirm({ title: 'Save accrual settings?', message: 'Accrual settings will be updated.', destructive: false });
    if (!ok) return;
    setSaving(true);
    try {
      const s = await apiSend<AccrualSettings>('PUT', '/api/accounting/interest-accrual/settings', {
        debitLedgerId: debitLedgerId || null,
        systemActorUserId: systemActorUserId || null,
        currency,
        enabled,
        effectiveFrom: effectiveFrom || null,
      });
      setSettings(s);
      show('Accrual settings saved.', 'success');
      await load();
    } catch (e) {
      show(isApiError(e) ? e.message : 'Could not save accrual settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const runAccrual = async () => {
    const ok = await notify.confirm({ title: 'Run accrual now?', message: 'This will process accruals for all eligible loans.', destructive: false });
    if (!ok) return;
    setRunning(true);
    setRunResult(null);
    try {
      const body = await apiSend<RunResult>('POST', `/api/accounting/interest-accrual/run?asOfDate=${encodeURIComponent(runDate)}`);
      setRunResult(body);
      const formattedAccrued = Number.isSafeInteger(body.accruedMinorUnits)
        ? formatMoney(String(body.accruedMinorUnits), { currency: currency || 'TZS', scale: 2 })
        : String(body.accruedMinorUnits);
      show(`Accrual run ${body.status}: ${body.loansAccrued} loans, ${formattedAccrued}.`, body.status === 'Completed' ? 'success' : 'error');
      await load();
    } catch (e) {
      show(isApiError(e) ? e.message : 'Accrual run failed.', 'error');
    } finally {
      setRunning(false);
    }
  };

  if (loading) return <LoadingState />;
  if (forbidden) return <ForbiddenState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="page">
      <PageHeader title="Interest accrual settings" />
      <div className="card" style={{ padding: '1rem', marginBottom: '1rem' }}>
        <h3>Configuration</h3>
        <div style={{ display: 'grid', gap: '0.75rem', maxWidth: 640 }}>
          <label htmlFor="accrual-debit-ledger">Debit ledger (Interest Receivable, COA 1505)
            <SearchableSelect id="accrual-debit-ledger" aria-label="Debit ledger" value={debitLedgerId} placeholder="Select..." options={ledgers.filter(l => l.code === '1505').map(l => ({ value: l.id, label: `${l.code} - ${l.name}` }))} onChange={setDebitLedgerId} />
          </label>
          <label>System actor user ID
            <input value={systemActorUserId} onChange={e => setSystemActorUserId(e.target.value)} />
          </label>
          <label>Currency
            <input value={currency} onChange={e => setCurrency(e.target.value)} />
          </label>
          <label>Effective from
            <input type="date" value={effectiveFrom} onChange={e => setEffectiveFrom(e.target.value)} />
          </label>
          <label>
            <input type="checkbox" checked={enabled} onChange={e => setEnabled(e.target.checked)} /> Enabled
          </label>
          <button type="button" onClick={save} disabled={saving}>{saving ? 'Saving...' : 'Save settings'}</button>
        </div>
        {settings?.configured && (
          <p style={{ marginTop: '0.5rem', color: 'green' }}>
            Configured: debit {settings.debitLedgerCode} ({settings.currency}); credit ledger is selected per loan product. {settings.enabled ? 'enabled' : 'disabled'}
          </p>
        )}
      </div>

      <div className="card" style={{ padding: '1rem', marginBottom: '1rem' }}>
        <h3>Manual accrual run</h3>
        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <input type="date" value={runDate} onChange={e => setRunDate(e.target.value)} />
          <button type="button" onClick={runAccrual} disabled={running}>{running ? 'Running...' : 'Run accrual'}</button>
        </div>
        {runResult && (
          <pre style={{ marginTop: '0.5rem', fontSize: '14px' }}>{JSON.stringify(runResult, null, 2)}</pre>
        )}
      </div>

      <div className="card" style={{ padding: '1rem' }}>
        <h3>Run history</h3>
        {history.length === 0 ? <EmptyState title="No runs yet." /> : (
          <table>
            <thead><tr><th>Date</th><th>Status</th><th>Processed</th><th>Accrued</th><th>Skipped</th><th>Failed</th><th>Amount (TZS)</th><th>Source</th></tr></thead>
            <tbody>
              {history.map(h => (
                <tr key={h.id}>
                  <td>{h.asOfDate}</td>
                  <td>{h.status}</td>
                  <td>{h.loansProcessed}</td>
                  <td>{h.loansAccrued}</td>
                  <td>{h.loansSkipped}</td>
                  <td>{h.loansFailed}</td>
                  <td>{Number.isSafeInteger(h.accruedMinorUnits) ? formatMoney(String(h.accruedMinorUnits), { currency: currency || 'TZS', scale: 2 }) : '—'}</td>
                  <td>{h.triggerSource}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
