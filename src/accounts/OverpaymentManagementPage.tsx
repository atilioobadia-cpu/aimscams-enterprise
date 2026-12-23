import { useCallback, useEffect, useRef, useState } from 'react';
import { PageHeader } from '../ui/PageHeader';
import { SearchableSelect } from '../ui/SearchableSelect';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { notify } from '../ui/notify';
import type { PostingOption } from '../api/transactions';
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
  const [cashLedgers, setCashLedgers] = useState<PostingOption[]>([]);
  const [cashLedgerId, setCashLedgerId] = useState('');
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
      const optionsResponse = await fetch('/api/transactions/posting-options', { credentials: 'include', signal: c.signal });
      if (!optionsResponse.ok) throw new Error('Approved refund ledgers could not be loaded.');
      const options = await optionsResponse.json();
      const choices = Array.isArray(options?.ledgers)
        ? options.ledgers.filter((ledger: PostingOption) => ledger.groupType === 'Asset' && ledger.code.startsWith('10'))
        : [];
      setCashLedgers(choices);
      setCashLedgerId((current) => choices.some((ledger: PostingOption) => ledger.id === current) ? current : '');
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') setError('Could not load overpayments.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); return () => controllerRef.current?.abort(); }, [load]);

  const resolve = async (id: string, resolution: string) => {
    if (resolution === 'Refund' && !cashLedgerId) {
      show('Select an approved cash or bank ledger first.', 'error');
      return;
    }
    const ok = await notify.confirm({ title: 'Submit overpayment refund?', message: 'Overpayment ' + id + ' will require independent checker approval.', destructive: false });
    if (!ok) return;
    try {
      const res = await fetch('/api/transactions/overpayments/' + id + '/resolve', {
        method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resolution, cashLedgerId }),
      });
      if (!res.ok) { const b = await res.json().catch(() => ({})); show(b?.error ?? 'Failed.', 'error'); return; }
      const body = await res.json().catch(() => ({}));
      show(body?.message ?? 'Refund submitted for independent checker approval.', 'success');
      await load();
    } catch { show('Failed.', 'error'); }
  };

  if (loading) return <LoadingState />;
  if (forbidden) return <ForbiddenState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="page">
      <PageHeader title="Overpayment management" />
      {records.length > 0 && (
        <label htmlFor="overpayment-ledger">Refund cash or bank ledger
          <SearchableSelect id="overpayment-ledger" aria-label="Refund cash or bank ledger" value={cashLedgerId} placeholder="Select an approved ledger" options={cashLedgers.map((ledger) => ({ value: ledger.id, label: `${ledger.code} - ${ledger.name}` }))} onChange={setCashLedgerId} />
        </label>
      )}
      {records.length === 0 ? <p>No pending overpayments.</p> : (
        <table>
          <thead><tr><th>Loan</th><th>Amount</th><th>Currency</th><th>Status</th><th>Created</th><th>Actions</th></tr></thead>
          <tbody>{records.map(r => (
            <tr key={r.id}><td>{r.loanAccountId}</td><td>{(r.amountMinorUnits / 100).toFixed(2)}</td><td>{r.currency}</td><td>{r.status === 'RefundPending' ? 'Refund pending checker approval' : r.status}</td><td>{r.createdAt}</td>
              <td>{r.status === 'Pending' ? <button type="button" onClick={() => resolve(r.id, 'Refund')}>Submit refund</button> : 'Awaiting approval'}</td></tr>
          ))}</tbody>
        </table>
      )}
    </div>
  );
}