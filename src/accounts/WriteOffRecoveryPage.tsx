import { useCallback, useEffect, useRef, useState } from 'react';
import { PageHeader } from '../ui/PageHeader';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { notify } from '../ui/notify';
import '../settings/branches.css';

type Loan = { id: string; accountNumber: string; memberName: string; balanceMinorUnits: number; status: string; currency: string };

export default function WriteOffRecoveryPage() {
  const show = (text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    if (tone === 'success') notify.success({ title: 'Success', message: text });
    else if (tone === 'error') notify.error({ title: 'Error', message: text });
    else notify.info({ title: 'Info', message: text });
  };
  const [loans, setLoans] = useState<Loan[]>([]);
  const [selectedLoan, setSelectedLoan] = useState('');
  const [amount, setAmount] = useState('');
  const [operation, setOperation] = useState<'WRITE_OFF' | 'RECOVERY'>('WRITE_OFF');
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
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
      const res = await fetch('/api/access/loans', { credentials: 'include', signal: c.signal });
      if (res.status === 403) { setForbidden(true); setLoading(false); return; }
      if (!res.ok) { setError('Could not load loans.'); setLoading(false); return; }
      const data = await res.json();
      setLoans(Array.isArray(data) ? data : (data.items ?? []));
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') setError('Could not load loans.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); return () => controllerRef.current?.abort(); }, [load]);

  const submit = async () => {
    if (!selectedLoan || !amount || !reason.trim()) { show('Select loan, amount and reason.', 'error'); return; }
    const ok = await notify.confirm({ title: `${operation} this loan?`, message: `${operation} of TZS ${Number(amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}. This cannot be undone.`, destructive: true });
    if (!ok) return;
    setSubmitting(true);
    try {
      const op = operation === 'WRITE_OFF' ? 'Loan Write Off' : 'Loan Recovery';
      const res = await fetch('/api/transactions', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: op, category: 'Client Transaction',
          amountMinorUnits: Math.round(parseFloat(amount) * 100),
          currency: 'TZS', feeMinorUnits: 0, taxMinorUnits: 0,
          reference: `${operation}-${Date.now()}`, narration: reason,
          valueDate: new Date().toISOString().slice(0, 10),
          sourceReference: `${operation}-${Date.now()}`, idempotencyKey: `idem-${operation}-${Date.now()}`,
          lines: [], loanPosting: { loanAccountId: selectedLoan, operation, principalMinorUnits: Math.round(parseFloat(amount) * 100), interestMinorUnits: 0, chargesMinorUnits: 0, penaltiesMinorUnits: 0, managementFeeMinorUnits: 0 },
        }),
      });
      if (!res.ok) { const b = await res.json().catch(() => ({})); show(b?.error ?? 'Operation failed.', 'error'); return; }
      show(`${operation} submitted for approval.`, 'success');
      setAmount(''); setReason(''); setSelectedLoan('');
    } finally { setSubmitting(false); }
  };

  if (loading) return <LoadingState />;
  if (forbidden) return <ForbiddenState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="page">
      <PageHeader title="Write-off and recovery" />
      <div className="card" style={{ padding: '1rem', maxWidth: 640 }}>
        <label>Operation
          <select value={operation} onChange={e => setOperation(e.target.value as 'WRITE_OFF' | 'RECOVERY')}>
            <option value="WRITE_OFF">Write-off</option>
            <option value="RECOVERY">Recovery</option>
          </select>
        </label>
        <label>Loan
          <select value={selectedLoan} onChange={e => setSelectedLoan(e.target.value)}>
            <option value="">Select loan...</option>
            {loans.map(l => <option key={l.id} value={l.id}>{l.accountNumber} - {l.memberName}</option>)}
          </select>
        </label>
        <label>Amount (major units)<input type="number" value={amount} onChange={e => setAmount(e.target.value)} /></label>
        <label>Reason<textarea value={reason} onChange={e => setReason(e.target.value)} /></label>
        <button type="button" onClick={submit} disabled={submitting}>{submitting ? 'Submitting...' : 'Submit'}</button>
      </div>
    </div>
  );
}