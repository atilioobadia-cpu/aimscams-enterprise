import { useCallback, useEffect, useRef, useState } from 'react';
import { Save } from 'lucide-react';
import { PageHeader } from '../ui/PageHeader';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { notify } from '../ui/notify';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import { PopupSelect } from '../ui/PopupSelect';
import './branches.css';

type Settings = { configured: boolean; debitLedgerId: string | null; creditLedgerId: string | null; systemActorUserId: string | null; currency: string; enabled: boolean; effectiveFrom: string | null; debitLedgerCode: string | null; creditLedgerCode: string | null };

export default function PenaltySettingsPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [ledgers, setLedgers] = useState<{ id: string; code: string; name: string }[]>([]);
  const [debitLedgerId, setDebitLedgerId] = useState('');
  const [creditLedgerId, setCreditLedgerId] = useState('');
  const [systemActorUserId, setSystemActorUserId] = useState('');
  const [currency, setCurrency] = useState('TZS');
  const [enabled, setEnabled] = useState(false);
  const [effectiveFrom, setEffectiveFrom] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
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
      const r = await fetch('/api/accounting/penalty-posting/settings', { credentials: 'include', signal: c.signal });
      if (r.status === 403) { setForbidden(true); setLoading(false); return; }
      if (!r.ok) { setError('Could not load penalty settings.'); setLoading(false); return; }
      const s: Settings = await r.json();
      setSettings(s);
      setDebitLedgerId(s.debitLedgerId ?? '');
      setCreditLedgerId(s.creditLedgerId ?? '');
      setSystemActorUserId(s.systemActorUserId ?? '');
      setCurrency(s.currency || 'TZS');
      setEnabled(s.enabled);
      setEffectiveFrom(s.effectiveFrom ?? '');
      const lr = await fetch('/api/accounting/ledgers', { credentials: 'include', signal: c.signal });
      if (lr.ok) { const d = await lr.json(); setLedgers(Array.isArray(d) ? d : (d.items ?? [])); }
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') setError('Could not load penalty settings.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); return () => controllerRef.current?.abort(); }, [load]);

  const save = async () => {
    const ok = await notify.confirm({ title: 'Save penalty settings?', message: 'Penalty settings will be updated.', destructive: false });
    if (!ok) return;
    setSaving(true);
    try {
      const res = await fetch('/api/accounting/penalty-posting/settings', {
        method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ debitLedgerId: debitLedgerId || null, creditLedgerId: creditLedgerId || null, systemActorUserId: systemActorUserId || null, currency, enabled, effectiveFrom: effectiveFrom || null }),
      });
      if (!res.ok) { const b = await res.json().catch(() => ({})); setError(b?.error ?? 'Could not save.'); return; }
      const s: Settings = await res.json();
      setSettings(s);
      await load();
    } finally { setSaving(false); }
  };

  if (loading) return <LoadingState />;
  if (forbidden) return <ForbiddenState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="page">
      <PageHeader title="Penalty posting settings" />
      <div className="card" style={{ padding: '1rem', maxWidth: 640 }}>
        <label>Debit ledger (Penalty receivable, Asset)
          <PopupSelect ariaLabel="Debit ledger" value={debitLedgerId} onChange={setDebitLedgerId} options={[{ value: '', label: 'Select...' }, ...ledgers.map(l => ({ value: l.id, label: `${l.code} - ${l.name}` }))]} />
        </label>
        <label>Credit ledger (Penalty income, Income)
          <PopupSelect ariaLabel="Credit ledger" value={creditLedgerId} onChange={setCreditLedgerId} options={[{ value: '', label: 'Select...' }, ...ledgers.map(l => ({ value: l.id, label: `${l.code} - ${l.name}` }))]} />
        </label>
        <label>System actor user ID<input value={systemActorUserId} onChange={e => setSystemActorUserId(e.target.value)} /></label>
        <label>Currency<input value={currency} onChange={e => setCurrency(e.target.value)} /></label>
        <label>Effective from<DatePicker ariaLabel="Effective from" value={effectiveFrom} onChange={setEffectiveFrom} /></label>
        <label><input type="checkbox" checked={enabled} onChange={e => setEnabled(e.target.checked)} /> Enabled</label>
        <ActionButton type="button" icon={<Save size={16} />} className="button-primary" onClick={save} disabled={saving}>{saving ? 'Saving...' : 'Save settings'}</ActionButton>
        {settings?.configured && <p style={{ color: 'green', marginTop: '0.5rem' }}>Configured: {settings.debitLedgerCode} / {settings.creditLedgerCode}</p>}
      </div>
    </div>
  );
}
