import { useCallback, useEffect, useRef, useState } from 'react';
import { apiGet, apiSend, isApiError } from '../api/client';
import type { PostingOption } from '../api/transactions';
import { formatMoney, parseMoneyToMinor } from '../ui/format';
import { PageHeader } from '../ui/PageHeader';
import { SearchableSelect } from '../ui/SearchableSelect';
import { ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { notify } from '../ui/notify';
import '../settings/branches.css';
import './account-forms.css';

type Loan = { id: string; accountNumber: string; memberName: string; balanceMinorUnits: number; status: string; currency: string };

export default function EarlySettlementPage() {
  const show = (text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    if (tone === 'success') notify.success({ title: 'Success', message: text });
    else if (tone === 'error') notify.error({ title: 'Error', message: text });
    else notify.info({ title: 'Info', message: text });
  };
  const [loans, setLoans] = useState<Loan[]>([]);
  const [cashLedgers, setCashLedgers] = useState<PostingOption[]>([]);
  const [principalLedgers, setPrincipalLedgers] = useState<PostingOption[]>([]);
  const [cashLedgerId, setCashLedgerId] = useState('');
  const [principalLedgerId, setPrincipalLedgerId] = useState('');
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
      const data = await apiGet<unknown>('/api/access/loan-accounts', c.signal);
      const items = Array.isArray(data) ? data : ((data as { items?: Record<string, unknown>[] })?.items ?? []);
      setLoans(items.map((item: Record<string, unknown>) => ({
        id: String(item.id ?? ''),
        accountNumber: String(item.accountNumber ?? ''),
        memberName: String(item.memberName ?? ''),
        balanceMinorUnits: item.balanceMinorUnits != null
          ? Number(item.balanceMinorUnits)
          : Number(parseMoneyToMinor(String(item.balance ?? '0')) ?? '0'),
        status: String(item.status ?? ''),
        currency: String(item.currency ?? 'TZS'),
      })).filter((item: Loan) => item.id && item.status.toLowerCase() !== 'closed'));

      try {
        const options = await apiGet<{ ledgers?: PostingOption[] }>('/api/transactions/posting-options', c.signal);
        const ledgers = Array.isArray(options?.ledgers) ? options.ledgers : [];
        const cash = ledgers.filter((l) => l.groupType === 'Asset' && l.code.startsWith('10'));
        const principal = ledgers.filter((l) => l.groupType === 'Asset' && ['1201', '1202', '1203', '1204', '1205'].includes(l.code));
        setCashLedgers(cash);
        setPrincipalLedgers(principal);
        if (cash.length > 0) setCashLedgerId((cur) => (cash.some((l) => l.id === cur) ? cur : cash[0].id));
        if (principal.length > 0) setPrincipalLedgerId((cur) => (principal.some((l) => l.id === cur) ? cur : principal[0].id));
      } catch {
        // Posting options may not be available in all test/role contexts; handled on submit.
      }
    } catch (e) {
      if (c.signal.aborted) return;
      if (isApiError(e) && e.status === 403) { setForbidden(true); return; }
      setError('Could not load loans.');
    } finally { if (!c.signal.aborted) setLoading(false); }
  }, []);

  useEffect(() => { load(); return () => controllerRef.current?.abort(); }, [load]);

  const submit = async () => {
    const minorText = parseMoneyToMinor(settlementAmount);
    const amountMinorUnits = minorText ? Number(minorText) : 0;
    if (!selectedLoan || !minorText || !Number.isSafeInteger(amountMinorUnits) || amountMinorUnits <= 0) {
      show('Select a loan and enter a valid positive settlement amount.', 'error');
      return;
    }
    if (!cashLedgerId || !principalLedgerId) {
      show('Select both a cash/bank ledger and a loan principal ledger before submitting.', 'error');
      return;
    }
    const ok = await notify.confirm({
      title: 'Submit early settlement?',
      message: `Early settlement of ${formatMoney(minorText, { currency: 'TZS', scale: 2 })}. This will be sent for approval.`,
      destructive: false,
    });
    if (!ok) return;
    setSubmitting(true);
    const stamp = Date.now();
    try {
      await apiSend('POST', '/api/transactions', {
        type: 'Loan Early Settlement',
        category: 'Client Transaction',
        amountMinorUnits,
        currency: 'TZS',
        feeMinorUnits: 0,
        taxMinorUnits: 0,
        reference: `ES-${stamp}`,
        narration: 'Early settlement',
        valueDate: new Date().toISOString().slice(0, 10),
        sourceReference: `ES-${stamp}`,
        idempotencyKey: `idem-es-${stamp}`,
        lines: [
          { ledgerId: cashLedgerId, debitMinorUnits: amountMinorUnits, creditMinorUnits: 0, component: 'Cash' },
          { ledgerId: principalLedgerId, debitMinorUnits: 0, creditMinorUnits: amountMinorUnits, component: 'Principal' },
        ],
        loanPosting: {
          loanAccountId: selectedLoan,
          operation: 'EARLY_SETTLEMENT',
          principalMinorUnits: amountMinorUnits,
          interestMinorUnits: 0,
          chargesMinorUnits: 0,
          penaltiesMinorUnits: 0,
          managementFeeMinorUnits: 0,
        },
      });
      show('Early settlement submitted for approval.', 'success');
      setSettlementAmount('');
      setSelectedLoan('');
    } catch (e) {
      show(isApiError(e) ? e.message : 'Settlement failed.', 'error');
    } finally { setSubmitting(false); }
  };

  const loan = loans.find(l => l.id === selectedLoan);

  if (loading) return <LoadingState />;
  if (forbidden) return <ForbiddenState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="page account-form-page">
      <PageHeader title="Early settlement" />
      <div className="card account-form-card">
        <div className="account-form-grid">
          <label className="account-form-field account-form-field-full" htmlFor="early-settlement-loan">Loan
            <SearchableSelect id="early-settlement-loan" aria-label="Loan" value={selectedLoan} placeholder="Select loan..."
              options={loans.map((item) => ({ value: item.id, label: `${item.accountNumber} - ${item.memberName} (Balance: ${formatMoney(String(item.balanceMinorUnits), { currency: item.currency || 'TZS', scale: 2 })})` }))} onChange={setSelectedLoan} />
          </label>
          {loan && <p className="account-form-note account-form-field-full">Outstanding balance: {formatMoney(String(loan.balanceMinorUnits), { currency: loan.currency || 'TZS', scale: 2 })}</p>}
          {cashLedgers.length > 0 && (
            <label className="account-form-field" htmlFor="early-settlement-cash">Cash or bank ledger
              <SearchableSelect id="early-settlement-cash" aria-label="Cash or bank ledger" value={cashLedgerId} placeholder="Select cash ledger"
                options={cashLedgers.map((l) => ({ value: l.id, label: `${l.code} - ${l.name}` }))} onChange={setCashLedgerId} />
            </label>
          )}
          {principalLedgers.length > 0 && (
            <label className="account-form-field" htmlFor="early-settlement-principal">Loan principal ledger
              <SearchableSelect id="early-settlement-principal" aria-label="Loan principal ledger" value={principalLedgerId} placeholder="Select principal ledger"
                options={principalLedgers.map((l) => ({ value: l.id, label: `${l.code} - ${l.name}` }))} onChange={setPrincipalLedgerId} />
            </label>
          )}
          <label className="account-form-field">Settlement amount (TZS)<input type="number" min="0" step="0.01" value={settlementAmount} onChange={e => setSettlementAmount(e.target.value)} /></label>
          <div className="account-form-actions">
            <button type="button" className="account-form-submit" onClick={submit} disabled={submitting}>{submitting ? 'Submitting...' : 'Submit settlement'}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
