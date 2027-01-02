import { useCallback, useEffect, useRef, useState } from 'react';
import { PageHeader } from '../ui/PageHeader';
import { SearchableSelect } from '../ui/SearchableSelect';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { RecordDetailModal } from '../ui/RecordDetailModal';
import { clickableRowProps } from '../ui/rowClick';
import { notify } from '../ui/notify';
import { csrfHeaders } from '../api/csrf';
import '../settings/branches.css';
import './SavingsTransactionPage.css';

type SavingsAccount = { id: string; accountNumber: string; clientId: string; memberName: string; balanceMinorUnits: number; status: string; currency: string };

export default function SavingsTransactionPage() {
  const show = (text: string, tone: 'info' | 'success' | 'error' = 'info') => {
    if (tone === 'success') notify.success({ title: 'Success', message: text });
    else if (tone === 'error') notify.error({ title: 'Error', message: text });
    else notify.info({ title: 'Info', message: text });
  };
  const [accounts, setAccounts] = useState<SavingsAccount[]>([]);
  const [selectedAccount, setSelectedAccount] = useState<string>('');
  const [amount, setAmount] = useState('');
  const [type, setType] = useState<'Savings Deposit' | 'Savings Withdrawal'>('Savings Deposit');
  const [reference, setReference] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [viewing, setViewing] = useState<SavingsAccount | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    const c = new AbortController();
    controllerRef.current = c;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const [savRes, clientRes] = await Promise.all([
        fetch('/api/access/savings-accounts', { credentials: 'include', signal: c.signal }),
        fetch('/api/clients', { credentials: 'include', signal: c.signal }),
      ]);
      if (savRes.status === 403 || clientRes.status === 403) { setForbidden(true); setLoading(false); return; }
      if (!savRes.ok) { setError('Could not load savings accounts.'); setLoading(false); return; }
      const savData = await savRes.json();
      const clientData = clientRes.ok ? await clientRes.json() : [];
      const clients = Array.isArray(clientData) ? clientData : (clientData.items ?? []);
      const clientMap = new Map(clients.map((cl: { id: string; fullName: string }) => [cl.id, cl.fullName]));
      const accounts = (Array.isArray(savData) ? savData : (savData.items ?? [])).map((a: { id: string; accountNumber: string; clientId: string; balanceMinorUnits: number; status: string; currency: string }) => ({
        ...a,
        memberName: clientMap.get(a.clientId) ?? a.clientId,
      }));
      setAccounts(accounts);
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') setError('Could not load savings accounts.');
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); return () => controllerRef.current?.abort(); }, [load]);

  const submit = async () => {
    if (!selectedAccount || !amount) { show('Select an account and enter an amount.', 'error'); return; }
    const ok = await notify.confirm({ title: `${type} this amount?`, message: `${type} of TZS ${Number(amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}.`, destructive: false });
    if (!ok) return;
    setSubmitting(true);
    try {
      const csrf = await csrfHeaders();
      const res = await fetch('/api/transactions', {
        method: 'POST', credentials: 'include',
        headers: { 'Content-Type': 'application/json', ...csrf },
        body: JSON.stringify({
          type, category: 'Client Transaction', amountMinorUnits: Math.round(parseFloat(amount) * 100),
          currency: 'TZS', feeMinorUnits: 0, taxMinorUnits: 0, reference, narration: `${type} via savings screen`,
          valueDate: new Date().toISOString().slice(0, 10), sourceReference: `SAV-${Date.now()}`,
          idempotencyKey: `idem-sav-${Date.now()}`, lines: [], savingsAccountId: selectedAccount,
        }),
      });
      if (!res.ok) { const b = await res.json().catch(() => ({})); show(b?.error ?? 'Transaction failed.', 'error'); return; }
      show(`${type} submitted for approval.`, 'success');
      setAmount(''); setReference('');
      await load();
    } finally { setSubmitting(false); }
  };

  if (loading) return <LoadingState />;
  if (forbidden) return <ForbiddenState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const acct = accounts.find(a => a.id === selectedAccount);

  return (
    <div className="page savings-transaction-page">
      <PageHeader title="Savings transactions" />
      <div className="card savings-transaction-card">
        <div className="savings-transaction-form">
          <label className="savings-transaction-field savings-transaction-account-field" htmlFor="savings-transaction-account">Account
            <SearchableSelect id="savings-transaction-account" aria-label="Savings account" value={selectedAccount} placeholder="Select account..." options={accounts.map(a => ({ value: a.id, label: `${a.accountNumber} - ${a.memberName}` }))} onChange={setSelectedAccount} />
          </label>
          {acct && <p className="savings-transaction-balance">Balance: {(acct.balanceMinorUnits / 100).toFixed(2)} {acct.currency} <span aria-hidden="true">·</span> Status: {acct.status}</p>}
          <label className="savings-transaction-field">Type
            <select value={type} onChange={e => setType(e.target.value as 'Savings Deposit' | 'Savings Withdrawal')}>
              <option value="Savings Deposit">Deposit</option>
              <option value="Savings Withdrawal">Withdrawal</option>
            </select>
          </label>
          <label className="savings-transaction-field">Amount (major units)<input type="number" value={amount} onChange={e => setAmount(e.target.value)} /></label>
          <label className="savings-transaction-field savings-transaction-reference-field">Reference<input value={reference} onChange={e => setReference(e.target.value)} /></label>
          <div className="savings-transaction-actions">
            <button className="savings-transaction-submit" type="button" onClick={submit} disabled={submitting}>{submitting ? 'Submitting...' : 'Submit'}</button>
          </div>
        </div>
      </div>
      <div className="card savings-transaction-accounts-card" style={{ padding: '1rem' }}>
        <h3>Accounts</h3>
        {accounts.length === 0 ? <EmptyState title="No savings accounts." /> : (
          <section className="savings-transaction-table-wrap" aria-label="Savings accounts">
          <table>
            <thead><tr><th>Account</th><th>Member</th><th>Balance</th><th>Status</th></tr></thead>
            <tbody>{accounts.map(a => (
              <tr key={a.id} {...clickableRowProps(() => setViewing(a))}><td>{a.accountNumber}</td><td>{a.memberName}</td><td>{(a.balanceMinorUnits / 100).toFixed(2)}</td><td>{a.status}</td></tr>
            ))}</tbody>
          </table>
        </section>
        )}
      </div>
      <RecordDetailModal
        open={viewing !== null}
        title={viewing ? `Savings account ${viewing.accountNumber}` : 'Savings account details'}
        onClose={() => setViewing(null)}
        sections={viewing ? [{
          title: 'Account summary',
          fields: [
            { label: 'Account number', value: viewing.accountNumber },
            { label: 'Member', value: viewing.memberName },
            { label: 'Balance', value: `${(viewing.balanceMinorUnits / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${viewing.currency}` },
            { label: 'Status', value: viewing.status },
          ],
        }] : []}
      />
    </div>
  );
}
