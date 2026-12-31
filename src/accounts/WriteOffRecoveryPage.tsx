import { useCallback, useEffect, useRef, useState } from 'react';
import { csrfHeaders } from '../api/csrf';
import { PageHeader } from '../ui/PageHeader';
import { PopupSelect } from '../ui/PopupSelect';
import { SearchableSelect } from '../ui/SearchableSelect';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { notify } from '../ui/notify';
import '../settings/branches.css';
import './account-forms.css';

type Loan = { id: string; accountNumber: string; memberName: string; balance: number; status: string };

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
      const res = await fetch('/api/access/loan-accounts', { credentials: 'include', signal: c.signal });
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
    const amountMinor = Math.round(parseFloat(amount) * 100);
    let recoveryNoticeId: string | undefined;
    if (operation === 'RECOVERY') {
      const noticeRes = await fetch(`/api/access/loan-accounts/${selectedLoan}/recovery-notices`, { credentials: 'include' });
      if (noticeRes.ok) {
        const notices = await noticeRes.json();
        const eligible = Array.isArray(notices) ? notices.find((n: { status?: string; id?: string }) => n.status === 'ISSUED') : null;
        if (eligible) recoveryNoticeId = eligible.id;
      }
      if (!recoveryNoticeId) { show('No eligible recovery notice found. Record one first.', 'error'); return; }
    }
    const lines = operation === 'RECOVERY'
      ? [
          { ledgerId: 'c17e219e-9360-4477-a232-952f96d62472', debitMinorUnits: amountMinor, creditMinorUnits: 0, component: 'Cash' },
          { ledgerId: 'ebd702e4-ca66-4fed-90ee-7bfef8799dc4', debitMinorUnits: 0, creditMinorUnits: amountMinor, component: 'RecoveryIncome' },
        ]
      : [
          { ledgerId: 'cd556b1c-ed90-40e3-b838-e0255bb40021', debitMinorUnits: amountMinor, creditMinorUnits: 0, component: 'ProvisionLiability' },
          { ledgerId: 'd7339961-4095-4ebc-b456-6e5c2233b605', debitMinorUnits: 0, creditMinorUnits: amountMinor, component: 'WriteOffPrincipal' },
        ];
    const ok = await notify.confirm({ title: `${operation} this loan?`, message: `${operation} of TZS ${Number(amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}. This cannot be undone.`, destructive: true });
    if (!ok) return;
    setSubmitting(true);
    try {
      const op = operation === 'WRITE_OFF' ? 'Loan Write Off' : 'Loan Recovery';
      const res = await fetch('/api/transactions', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...(await csrfHeaders()) },
        body: JSON.stringify({
          type: op, category: 'Client Transaction',
          amountMinorUnits: Math.round(parseFloat(amount) * 100),
          currency: 'TZS', feeMinorUnits: 0, taxMinorUnits: 0,
          reference: `${operation}-${Date.now()}`, narration: reason,
          valueDate: new Date().toISOString().slice(0, 10),
          sourceReference: `${operation}-${Date.now()}`, idempotencyKey: `idem-${operation}-${Date.now()}`,
          lines: lines, loanPosting: { loanAccountId: selectedLoan, operation, principalMinorUnits: Math.round(parseFloat(amount) * 100), interestMinorUnits: 0, chargesMinorUnits: 0, penaltiesMinorUnits: 0, managementFeeMinorUnits: 0, recoveryNoticeId: recoveryNoticeId },
        }),
      });
      if (!res.ok) { const b = await res.json().catch(() => ({})); show(b?.message ?? b?.error ?? 'Operation failed.', 'error'); return; }
      const created = await res.json();
      if (created?.id) {
        const submitRes = await fetch(`/api/transactions/${created.id}/submit`, { method: 'POST', credentials: 'include', headers: { ...(await csrfHeaders()) } });
        if (!submitRes.ok) { const b = await submitRes.json().catch(() => ({})); show(b?.message ?? b?.error ?? 'Transaction created but submit failed.', 'error'); return; }
      }
      show(`${operation} submitted for approval.`, 'success');
      setAmount(''); setReason(''); setSelectedLoan('');
    } finally { setSubmitting(false); }
  };

  if (loading) return <LoadingState />;
  if (forbidden) return <ForbiddenState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="page account-form-page">
      <PageHeader title="Write-off and recovery" />
      <div className="card account-form-card">
        <div className="account-form-grid">
          <div className="account-form-field">
            <PopupSelect
              label="Operation"
              ariaLabel="Operation"
              value={operation}
              options={[
                { value: 'WRITE_OFF', label: 'Write-off' },
                { value: 'RECOVERY', label: 'Recovery' },
              ]}
              onChange={(value) => setOperation(value as 'WRITE_OFF' | 'RECOVERY')}
            />
          </div>
          <label className="account-form-field" htmlFor="write-off-loan">Loan
            <SearchableSelect id="write-off-loan" aria-label="Loan" value={selectedLoan} placeholder="Select loan..." options={loans.map(l => ({ value: l.id, label: `${l.accountNumber} - ${l.memberName}` }))} onChange={setSelectedLoan} />
          </label>
          <label className="account-form-field">Amount (major units)<input type="number" value={amount} onChange={e => setAmount(e.target.value)} /></label>
          <label className="account-form-field account-form-field-full">Reason<textarea value={reason} onChange={e => setReason(e.target.value)} /></label>
          <div className="account-form-actions account-form-field-full">
            <button type="button" className="account-form-submit" onClick={submit} disabled={submitting}>{submitting ? 'Submitting...' : 'Submit'}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
