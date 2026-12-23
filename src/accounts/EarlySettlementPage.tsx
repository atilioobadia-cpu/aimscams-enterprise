import { useCallback, useEffect, useRef, useState } from 'react';
import { PageHeader } from '../ui/PageHeader';
import { SearchableSelect } from '../ui/SearchableSelect';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { notify } from '../ui/notify';
import '../settings/branches.css';

type Loan = { id: string; accountNumber: string; memberName: string; balanceMinorUnits: number; status: string; currency: string };

export default function EarlySettlementPage() {
  const show = (text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    if (tone === 'success') notify.success({ title: 'Success', message: text });
    else if (tone === 'error') notify.error({ title: 'Error', message: text });
    else notify.info({ title: 'Info', message: text });
  };
  const [loans, setLoans] = useState<Loan[]>([]);
  const [selectedLoan, setSelectedLoan] = useState('');
  const [settlementAmount, setSettlementAmount] = useState('');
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
      // Loan accounts are exposed by the shared access endpoint used by the
      // Loans page. Keep the settlement workflow on the same authorized data
      // contract instead of calling the non-existent `/api/access/loans` path.
      const res = await fetch('/api/access/loan-accounts', { credentials: 'include', signal: c.signal });
      if (res.status === 403) { setForbidden(true); setLoading(false); return; }
      if (!res.ok) { setError('Could not load loans.'); setLoading(false); return; }
      const data = await res.json();
      const items = Array.isArray(data) ? data : (data.items ?? []);
      setLoans(items.map((item: Record<string, unknown>) => ({
        id: String(item.id ?? ''),
        accountNumber: String(item.accountNumber ?? ''),
        memberName: String(item.memberName ?? ''),
        balanceMinorUnits: Math.round(Number(item.balanceMinorUnits ?? item.balance ?? 0) * (item.balanceMinorUnits == null ? 100 : 1)),
        status: String(item.status ?? ''),
        currency: String(item.currency ?? 'TZS'),
      })).filter((item: Loan) => item.id && item.status.toLowerCase() !== 'closed'));
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') setError('Could not load loans.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); return () => controllerRef.current?.abort(); }, [load]);

  const submit = async () => {
    if (!selectedLoan || !settlementAmount) { show('Select a loan and enter settlement amount.', 'error'); return; }
    const ok = await notify.confirm({ title: 'Submit early settlement?', message: `Early settlement of TZS ${Number(settlementAmount).toLocaleString('en-US', { minimumFractionDigits: 2 })}. This will be sent for approval.`, destructive: false });
    if (!ok) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/transactions', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'Loan Early Settlement', category: 'Client Transaction',
          amountMinorUnits: Math.round(parseFloat(settlementAmount) * 100),
          currency: 'TZS', feeMinorUnits: 0, taxMinorUnits: 0,
          reference: `ES-${Date.now()}`, narration: 'Early settlement',
          valueDate: new Date().toISOString().slice(0, 10),
          sourceReference: `ES-${Date.now()}`, idempotencyKey: `idem-es-${Date.now()}`,
          lines: [], loanPosting: { loanAccountId: selectedLoan, operation: 'EARLY_SETTLEMENT', principalMinorUnits: Math.round(parseFloat(settlementAmount) * 100), interestMinorUnits: 0, chargesMinorUnits: 0, penaltiesMinorUnits: 0, managementFeeMinorUnits: 0 },
        }),
      });
      if (!res.ok) { const b = await res.json().catch(() => ({})); show(b?.error ?? 'Settlement failed.', 'error'); return; }
      show('Early settlement submitted for approval.', 'success');
      setSettlementAmount(''); setSelectedLoan('');
    } finally { setSubmitting(false); }
  };

  const loan = loans.find(l => l.id === selectedLoan);

  if (loading) return <LoadingState />;
  if (forbidden) return <ForbiddenState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="page">
      <PageHeader title="Early settlement" />
      <div className="card" style={{ padding: '1rem', maxWidth: 640 }}>
        <label htmlFor="early-settlement-loan">Loan
          <SearchableSelect id="early-settlement-loan" aria-label="Loan" value={selectedLoan} placeholder="Select loan..."
            options={loans.map((loan) => ({ value: loan.id, label: `${loan.accountNumber} - ${loan.memberName} (Balance: ${(loan.balanceMinorUnits / 100).toFixed(2)})` }))} onChange={setSelectedLoan} />
        </label>
        {loan && <p>Outstanding balance: {(loan.balanceMinorUnits / 100).toFixed(2)} {loan.currency}</p>}
        <label>Settlement amount (major units)<input type="number" value={settlementAmount} onChange={e => setSettlementAmount(e.target.value)} /></label>
        <button type="button" onClick={submit} disabled={submitting}>{submitting ? 'Submitting...' : 'Submit settlement'}</button>
      </div>
    </div>
  );
}
