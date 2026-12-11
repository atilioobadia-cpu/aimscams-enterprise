import ReportPage from './ReportPage';
import { useEffect, useState } from 'react';
import { apiGet, apiSend, isApiError } from '../api/client';
import { ErrorState, LoadingState } from '../ui/States';
import { DetailSections } from '../ui/DetailSections';
import './ReconciliationReportPage.css';

type LoanReconciliation = {
  principalSubledgerMinorUnits: number;
  principalJournalMinorUnits: number;
  principalVarianceMinorUnits: number;
  provisionSubledgerMinorUnits: number;
  provisionLiabilityJournalMinorUnits: number;
  provisionVarianceMinorUnits: number;
  accruedInterestSubledgerMinorUnits: number;
  accruedInterestJournalMinorUnits: number;
  accruedInterestVarianceMinorUnits: number;
  writtenOffPrincipalSubledgerMinorUnits: number;
  writtenOffPrincipalJournalMinorUnits: number;
  writtenOffPrincipalVarianceMinorUnits: number;
  recoveredAfterWriteOffSubledgerMinorUnits: number;
  recoveredAfterWriteOffJournalMinorUnits: number;
  recoveredAfterWriteOffVarianceMinorUnits: number;
  loanAccountCount: number;
  loanJournalLineCount: number;
  hasSourceData: boolean;
  isReconciled: boolean;
};

export default function ReconciliationReportPage() {
  const [loanReconciliation, setLoanReconciliation] = useState<LoanReconciliation | null>(null);
  const [loanReconciliationLoading, setLoanReconciliationLoading] = useState(true);
  const [loanReconciliationError, setLoanReconciliationError] = useState<string | null>(null);
  const [savingsReconciliation, setSavingsReconciliation] = useState<Record<string, unknown> | null>(null);
  const [branchConsolidation, setBranchConsolidation] = useState<Record<string, unknown> | null>(null);
  const [cashBankAccounts, setCashBankAccounts] = useState<Array<Record<string, unknown>>>([]);
  const [selectedCashBankAccountId, setSelectedCashBankAccountId] = useState<string>('');
  const [bankStatus, setBankStatus] = useState<Record<string, unknown> | null>(null);
  const [bankLines, setBankLines] = useState<Array<Record<string, unknown>>>([]);
  const [bankActionMessage, setBankActionMessage] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    apiGet<LoanReconciliation>('/api/accounting/loan-reconciliation', controller.signal)
      .then(setLoanReconciliation)
      .catch(error => { if (!controller.signal.aborted) setLoanReconciliationError(isApiError(error) ? error.message : 'Loan reconciliation could not be loaded.'); })
      .finally(() => { if (!controller.signal.aborted) setLoanReconciliationLoading(false); });
    apiGet<Record<string, unknown>>('/api/accounting/savings-share-reconciliation', controller.signal).then(setSavingsReconciliation).catch(() => {});
    apiGet<Record<string, unknown>>('/api/accounting/branch-consolidation', controller.signal).then(setBranchConsolidation).catch(() => {});
    apiGet<Array<Record<string, unknown>>>('/api/accounting/cash-bank-accounts', controller.signal).then((accounts) => {
      setCashBankAccounts(accounts ?? []);
      if (accounts && accounts.length > 0) setSelectedCashBankAccountId(String(accounts[0].id ?? ''));
    }).catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!selectedCashBankAccountId) return;
    const controller = new AbortController();
    apiGet<Record<string, unknown>>(`/api/accounting/bank-reconciliation/status?cashBankAccountId=${selectedCashBankAccountId}`, controller.signal)
      .then(setBankStatus).catch(() => {});
    apiGet<Array<Record<string, unknown>>>(`/api/accounting/bank-reconciliation/lines?cashBankAccountId=${selectedCashBankAccountId}`, controller.signal)
      .then(setBankLines).catch(() => {});
    return () => controller.abort();
  }, [selectedCashBankAccountId]);

  const runAutoMatch = async () => {
    try {
      const res = await apiSend<{ matched: number }>('POST', '/api/accounting/bank-reconciliation/auto-match');
      setBankActionMessage(`Auto-match completed: ${res?.matched ?? 0} matched.`);
      // refresh
      const st = await apiGet<Record<string, unknown>>(`/api/accounting/bank-reconciliation/status?cashBankAccountId=${selectedCashBankAccountId}`);
      setBankStatus(st);
      const ls = await apiGet<Array<Record<string, unknown>>>(`/api/accounting/bank-reconciliation/lines?cashBankAccountId=${selectedCashBankAccountId}`);
      setBankLines(ls);
    } catch {
      setBankActionMessage('Auto-match failed.');
    }
  };

  return <>
    <section className="shell-panel" aria-label="Loan subledger reconciliation">
      <h2>Loan subledger to journal</h2>
      {loanReconciliationLoading ? <LoadingState label="Loading loan reconciliation…" />
        : loanReconciliationError ? <ErrorState message={loanReconciliationError} />
          : !loanReconciliation?.hasSourceData ? <p>No loan posting data is available to reconcile.</p>
           : (<DetailSections sections={[{
               title: 'Loan reconciliation',
               fields: [
                 { label: 'Loan accounts', value: loanReconciliation.loanAccountCount },
                 { label: 'Principal subledger', value: loanReconciliation.principalSubledgerMinorUnits.toLocaleString() },
                 { label: 'Principal journal', value: loanReconciliation.principalJournalMinorUnits.toLocaleString() },
                 { label: 'Principal variance', value: loanReconciliation.principalVarianceMinorUnits.toLocaleString() },
                 { label: 'Provision subledger', value: loanReconciliation.provisionSubledgerMinorUnits.toLocaleString() },
                 { label: 'Provision liability journal', value: loanReconciliation.provisionLiabilityJournalMinorUnits.toLocaleString() },
                 { label: 'Provision variance', value: loanReconciliation.provisionVarianceMinorUnits.toLocaleString() },
                 { label: 'Accrued interest subledger', value: loanReconciliation.accruedInterestSubledgerMinorUnits.toLocaleString() },
                 { label: 'Interest receivable journal', value: loanReconciliation.accruedInterestJournalMinorUnits.toLocaleString() },
                 { label: 'Accrued interest variance', value: loanReconciliation.accruedInterestVarianceMinorUnits.toLocaleString() },
                 { label: 'Written-off principal subledger', value: loanReconciliation.writtenOffPrincipalSubledgerMinorUnits.toLocaleString() },
                 { label: 'Written-off principal journal', value: loanReconciliation.writtenOffPrincipalJournalMinorUnits.toLocaleString() },
                 { label: 'Written-off principal variance', value: loanReconciliation.writtenOffPrincipalVarianceMinorUnits.toLocaleString() },
                 { label: 'Post-write-off recoveries subledger', value: loanReconciliation.recoveredAfterWriteOffSubledgerMinorUnits.toLocaleString() },
                 { label: 'Recovery income journal', value: loanReconciliation.recoveredAfterWriteOffJournalMinorUnits.toLocaleString() },
                 { label: 'Recovery variance', value: loanReconciliation.recoveredAfterWriteOffVarianceMinorUnits.toLocaleString() },
                 { label: 'Result', value: loanReconciliation.isReconciled ? 'Reconciled' : 'Variance found' },
               ],
              }]} />)
            }
    </section>
    <section className="shell-panel" aria-label="Savings and share reconciliation">
      <h2>Savings and share reconciliation</h2>
      {savingsReconciliation ? (
        <dl className="loan-reconciliation-summary">
          <div><dt>Total GL net (minor units)</dt><dd>{Number(savingsReconciliation.totalGlNetMinorUnits ?? 0).toLocaleString()}</dd></div>
          <div><dt>Total subsidiary balance (minor units)</dt><dd>{Number(savingsReconciliation.totalSubsidiaryBalanceMinorUnits ?? 0).toLocaleString()}</dd></div>
          <div><dt>Total variance (minor units)</dt><dd>{Number(savingsReconciliation.totalVarianceMinorUnits ?? 0).toLocaleString()}</dd></div>
          <div><dt>Result</dt><dd>{savingsReconciliation.isReconciled ? 'Reconciled' : 'Variance found'}</dd></div>
        </dl>
      ) : <p>Loading savings and share reconciliation…</p>}
    </section>
    <section className="shell-panel" aria-label="Branch consolidation">
      <h2>Branch consolidation</h2>
      {branchConsolidation ? (
        <dl className="loan-reconciliation-summary">
          <div><dt>Consolidated transactions</dt><dd>{String(branchConsolidation.consolidatedTransactionCount ?? '')}</dd></div>
          <div><dt>Consolidated debit (minor units)</dt><dd>{Number(branchConsolidation.consolidatedDebitMinorUnits ?? 0).toLocaleString()}</dd></div>
          <div><dt>Consolidated credit (minor units)</dt><dd>{Number(branchConsolidation.consolidatedCreditMinorUnits ?? 0).toLocaleString()}</dd></div>
          <div><dt>Net (minor units)</dt><dd>{Number(branchConsolidation.consolidatedNetMinorUnits ?? 0).toLocaleString()}</dd></div>
        </dl>
      ) : <p>Loading branch consolidation…</p>}
    </section>
    <section className="shell-panel" aria-label="Bank and teller reconciliation">
      <h2>Bank and teller reconciliation</h2>
      <div style={{ marginBottom: '0.5rem' }}>
        <label htmlFor="cashBankSelect"> Cash/bank account: </label>
        <select id="cashBankSelect" value={selectedCashBankAccountId} onChange={e => setSelectedCashBankAccountId(e.target.value)}>
          {cashBankAccounts.map(a => <option key={String(a.id)} value={String(a.id)}>{String(a.name ?? a.accountNumber ?? a.id)}</option>)}
        </select>
        <button type="button" onClick={runAutoMatch} style={{ marginLeft: '0.5rem' }}>Run auto-match</button>
      </div>
      {bankActionMessage && <p>{bankActionMessage}</p>}
      {bankStatus && (
        <dl className="loan-reconciliation-summary">
          <div><dt>Total lines</dt><dd>{String(bankStatus.totalLines ?? '')}</dd></div>
          <div><dt>Matched</dt><dd>{String(bankStatus.matchedLines ?? '')}</dd></div>
          <div><dt>Unmatched</dt><dd>{String(bankStatus.unmatchedLines ?? '')}</dd></div>
          <div><dt>Partial</dt><dd>{String(bankStatus.partialLines ?? '')}</dd></div>
          <div><dt>Duplicate</dt><dd>{String(bankStatus.duplicateLines ?? '')}</dd></div>
          <div><dt>Exception</dt><dd>{String(bankStatus.exceptionLines ?? '')}</dd></div>
          <div><dt>Matched amount</dt><dd>{Number(bankStatus.matchedAmountMinorUnits ?? 0).toLocaleString()}</dd></div>
          <div><dt>Unmatched amount</dt><dd>{Number(bankStatus.unmatchedAmountMinorUnits ?? 0).toLocaleString()}</dd></div>
          <div><dt>Result</dt><dd>{bankStatus.isReconciled ? 'Reconciled' : 'Variance found'}</dd></div>
        </dl>
      )}
      <table style={{ width: '100%', fontSize: '0.85rem' }}>
        <thead><tr><th>Date</th><th>Reference</th><th>Amount</th><th>Status</th></tr></thead>
        <tbody>
          {bankLines.map(l => (
            <tr key={String(l.id)}>
              <td>{String(l.valueDate ?? '')}</td>
              <td>{String(l.reference ?? '')}</td>
              <td>{Number(l.amountMinorUnits ?? 0).toLocaleString()}</td>
              <td>{String(l.status ?? '')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
    <ReportPage
    title="Reconciliation"
    dataEndpoint="/api/accounting/reconciliation"
    columns={[
      'Ledger code',
      'Ledger name',
      'Debit (TZS minor units)',
      'Credit (TZS minor units)',
      'Net (TZS minor units)',
      'Journal net (TZS minor units)',
      'Variance (TZS minor units)',
    ]}
    columnFields={{
      'Ledger code': 'ledgerCode',
      'Ledger name': 'ledgerName',
      'Debit (TZS minor units)': 'debitMinorUnits',
      'Credit (TZS minor units)': 'creditMinorUnits',
      'Net (TZS minor units)': 'netMinorUnits',
      'Journal net (TZS minor units)': 'journalNetMinorUnits',
      'Variance (TZS minor units)': 'varianceMinorUnits',
    }}
    />
  </>;
}
