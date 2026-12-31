import ReportPage from './ReportPage';
import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { ActionButton } from '../ui/ActionButton';
import { SearchableSelect } from '../ui/SearchableSelect';
import { apiGet, apiSend, isApiError } from '../api/client';
import { EmptyState, ErrorState, LoadingState } from '../ui/States';
import { DetailSections } from '../ui/DetailSections';
import { notify } from '../ui/notify';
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
  const [savingsLoading, setSavingsLoading] = useState(true);
  const [savingsError, setSavingsError] = useState<string | null>(null);
  const [branchConsolidation, setBranchConsolidation] = useState<Record<string, unknown> | null>(null);
  const [branchLoading, setBranchLoading] = useState(true);
  const [branchError, setBranchError] = useState<string | null>(null);
  const [retryToken, setRetryToken] = useState(0);
  const [cashBankLoading, setCashBankLoading] = useState(true);
  const [cashBankError, setCashBankError] = useState<string | null>(null);
  const [bankLoading, setBankLoading] = useState(false);
  const [bankError, setBankError] = useState<string | null>(null);
  const [cashBankAccounts, setCashBankAccounts] = useState<Array<Record<string, unknown>>>([]);
  const [selectedCashBankAccountId, setSelectedCashBankAccountId] = useState<string>('');
  const [bankStatus, setBankStatus] = useState<Record<string, unknown> | null>(null);
  const [bankLines, setBankLines] = useState<Array<Record<string, unknown>>>([]);
  const [bankActionMessage, setBankActionMessage] = useState<string | null>(null);

  useEffect(() => {
    void retryToken;
    const controller = new AbortController();
    apiGet<LoanReconciliation>('/api/accounting/loan-reconciliation', controller.signal)
      .then(setLoanReconciliation)
      .catch(error => { if (!controller.signal.aborted) setLoanReconciliationError(isApiError(error) ? error.message : 'Loan reconciliation could not be loaded.'); })
      .finally(() => { if (!controller.signal.aborted) setLoanReconciliationLoading(false); });
    setSavingsLoading(true);
    setSavingsError(null);
    apiGet<Record<string, unknown>>('/api/accounting/savings-share-reconciliation', controller.signal)
      .then(setSavingsReconciliation)
      .catch(error => { if (!controller.signal.aborted) setSavingsError(isApiError(error) ? error.message : 'Savings/share reconciliation could not be loaded.'); })
      .finally(() => { if (!controller.signal.aborted) setSavingsLoading(false); });
    setBranchLoading(true);
    setBranchError(null);
    apiGet<Record<string, unknown>>('/api/accounting/branch-consolidation', controller.signal)
      .then(setBranchConsolidation)
      .catch(error => { if (!controller.signal.aborted) setBranchError(isApiError(error) ? error.message : 'Branch consolidation could not be loaded.'); })
      .finally(() => { if (!controller.signal.aborted) setBranchLoading(false); });
    setCashBankLoading(true);
    setCashBankError(null);
    apiGet<Array<Record<string, unknown>>>('/api/accounting/cash-bank-accounts', controller.signal).then((accounts) => {
      const available = accounts ?? [];
      setCashBankAccounts(available);
      if (available.length > 0) setSelectedCashBankAccountId(current => available.some(a => String(a.id ?? '') === current) ? current : String(available[0].id ?? ''));
    }).catch(error => { if (!controller.signal.aborted) setCashBankError(isApiError(error) ? error.message : 'Cash/bank accounts could not be loaded.'); })
      .finally(() => { if (!controller.signal.aborted) setCashBankLoading(false); });
    return () => controller.abort();
  }, [retryToken]);

  useEffect(() => {
    void retryToken;
    if (!selectedCashBankAccountId) {
      setBankStatus(null);
      setBankLines([]);
      setBankLoading(false);
      return;
    }
    const controller = new AbortController();
    setBankLoading(true);
    setBankError(null);
    Promise.all([
      apiGet<Record<string, unknown>>('/api/accounting/bank-reconciliation/status?cashBankAccountId=' + selectedCashBankAccountId, controller.signal),
      apiGet<Array<Record<string, unknown>>>('/api/accounting/bank-reconciliation/lines?cashBankAccountId=' + selectedCashBankAccountId, controller.signal)
    ])
      .then(([status, lines]) => {
        setBankStatus(status);
        setBankLines(lines ?? []);
      })
      .catch(error => { if (!controller.signal.aborted) setBankError(isApiError(error) ? error.message : 'Bank reconciliation could not be loaded.'); })
      .finally(() => { if (!controller.signal.aborted) setBankLoading(false); });
    return () => controller.abort();
  }, [selectedCashBankAccountId, retryToken]);

  const runAutoMatch = async () => {
    try {
      const res = await apiSend<{ matched: number }>('POST', '/api/accounting/bank-reconciliation/auto-match');
      const message = `Auto-match completed: ${res?.matched ?? 0} matched.`;
      setBankActionMessage(message);
      notify.success({ title: 'Bank auto-match completed', message });
      // refresh
      const st = await apiGet<Record<string, unknown>>(`/api/accounting/bank-reconciliation/status?cashBankAccountId=${selectedCashBankAccountId}`);
      setBankStatus(st);
      const ls = await apiGet<Array<Record<string, unknown>>>(`/api/accounting/bank-reconciliation/lines?cashBankAccountId=${selectedCashBankAccountId}`);
      setBankLines(ls);
    } catch (error) {
      const message = isApiError(error) ? error.message : 'Auto-match failed.';
      setBankActionMessage(message);
      notify.error({ title: 'Bank auto-match failed', message });
    }
  };

  return <div className="reconciliation-page">
    <ReportPage
      title="Ledger Reconciliation"
      showTotals
      dataEndpoint="/api/accounting/reconciliation"
      columns={[
        'Ledger code',
        'Ledger name',
        'Debit (TZS)',
        'Credit (TZS)',
        'Net (TZS)',
        'Journal net (TZS)',
        'Variance (TZS)',
      ]}
      columnFields={{
        'Ledger code': 'ledgerCode',
        'Ledger name': 'ledgerName',
        'Debit (TZS)': 'debitMinorUnits',
        'Credit (TZS)': 'creditMinorUnits',
        'Net (TZS)': 'netMinorUnits',
        'Journal net (TZS)': 'journalNetMinorUnits',
        'Variance (TZS)': 'varianceMinorUnits',
      }}
    />
    <section className="shell-panel reconciliation-section" aria-label="Loan subledger reconciliation">
      <header className="shell-panel-header"><h2>Loan subledger to journal</h2></header>
      <div className="reconciliation-section-content">
      {loanReconciliationLoading ? <LoadingState label="Loading loan reconciliation…" />
        : loanReconciliationError ? <ErrorState message={loanReconciliationError} onRetry={() => setRetryToken(value => value + 1)} />
          : !loanReconciliation?.hasSourceData ? <EmptyState title="No loan posting data to reconcile" description="Loan and journal totals appear after loan transactions have posted." />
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
      </div>
    </section>
    <section className="shell-panel reconciliation-section" aria-label="Savings and share reconciliation">
      <header className="shell-panel-header"><h2>Savings and share reconciliation</h2></header>
      <div className="reconciliation-section-content">
      {savingsLoading ? <LoadingState label="Loading savings and share reconciliation…" />
        : savingsError ? <ErrorState message={savingsError} onRetry={() => setRetryToken(value => value + 1)} />
          : !savingsReconciliation?.hasSourceData
            ? <EmptyState title="No savings/share balances to reconcile" description="A result will appear when account balances or control-ledger activity exist." />
            : <dl className="loan-reconciliation-summary">
                <div><dt>Total GL net (TZS)</dt><dd>{Number(savingsReconciliation.totalGlNetMinorUnits ?? 0).toLocaleString()}</dd></div>
                <div><dt>Total subsidiary balance (TZS)</dt><dd>{Number(savingsReconciliation.totalSubsidiaryBalanceMinorUnits ?? 0).toLocaleString()}</dd></div>
                <div><dt>Total variance (TZS)</dt><dd>{Number(savingsReconciliation.totalVarianceMinorUnits ?? 0).toLocaleString()}</dd></div>
                <div><dt>Result</dt><dd>{savingsReconciliation.isReconciled ? 'Reconciled' : 'Variance or mapping issue'}</dd></div>
                <div><dt>Ledger mappings</dt><dd>{(Array.isArray(savingsReconciliation.items) ? savingsReconciliation.items as Array<Record<string, unknown>> : []).map(item => String(item.productName ?? '') + ': ' + String(item.ledgerMappingStatus ?? 'Unknown')).join('; ')}</dd></div>
              </dl>}
      </div>
    </section>
    <section className="shell-panel reconciliation-section" aria-label="Branch consolidation">
      <header className="shell-panel-header"><h2>Branch consolidation</h2></header>
      <div className="reconciliation-section-content">
      {branchLoading ? <LoadingState label="Loading branch consolidation…" />
        : branchError ? <ErrorState message={branchError} onRetry={() => setRetryToken(value => value + 1)} />
          : Number(branchConsolidation?.consolidatedTransactionCount ?? 0) === 0
            ? <EmptyState title="No posted journal activity to consolidate" description="Branch totals appear after transactions have posted." />
            : branchConsolidation ? (
        <dl className="loan-reconciliation-summary">
          <div><dt>Consolidated transactions</dt><dd>{String(branchConsolidation.consolidatedTransactionCount ?? '')}</dd></div>
          <div><dt>Consolidated debit (TZS)</dt><dd>{Number(branchConsolidation.consolidatedDebitMinorUnits ?? 0).toLocaleString()}</dd></div>
          <div><dt>Consolidated credit (TZS)</dt><dd>{Number(branchConsolidation.consolidatedCreditMinorUnits ?? 0).toLocaleString()}</dd></div>
          <div><dt>Net (TZS)</dt><dd>{Number(branchConsolidation.consolidatedNetMinorUnits ?? 0).toLocaleString()}</dd></div>
        </dl>
      ) : <ErrorState message="Branch consolidation returned no result." onRetry={() => setRetryToken(value => value + 1)} />}
      </div>
    </section>
    <section className="shell-panel reconciliation-section" aria-label="Bank and teller reconciliation">
      <header className="shell-panel-header"><h2>Bank and teller reconciliation</h2></header>
      <div className="reconciliation-section-content">
      <div className="reconciliation-controls">
        <label htmlFor="cashBankSelect">Cash/bank account</label>
        {cashBankLoading ? <LoadingState label="Loading cash/bank accounts…" />
          : cashBankError ? <ErrorState message={cashBankError} onRetry={() => setRetryToken(value => value + 1)} />
            : cashBankAccounts.length === 0 ? <EmptyState title="No cash/bank accounts configured" />
              : <>
                <SearchableSelect id="cashBankSelect" aria-label="Cash or bank account" value={selectedCashBankAccountId} options={cashBankAccounts.map(a => ({ value: String(a.id), label: String(a.name ?? a.accountNumber ?? a.id) }))} onChange={setSelectedCashBankAccountId} />
                <ActionButton type="button" icon={<RefreshCw />} className="button-primary" onClick={runAutoMatch} disabled={!selectedCashBankAccountId || bankLoading}>Run auto-match</ActionButton>
              </>}
      </div>
      {bankActionMessage && <p className="reconciliation-action-message" role="status">{bankActionMessage}</p>}
      {bankLoading ? <LoadingState label="Loading bank reconciliation…" />
        : bankError ? <ErrorState message={bankError} onRetry={() => setRetryToken(value => value + 1)} />
          : bankStatus && Number(bankStatus.totalLines ?? 0) === 0
            ? <EmptyState title="No statement lines to reconcile" description="Import a bank statement to compare it with posted journal activity." />
            : bankStatus && (
        <dl className="loan-reconciliation-summary">
          <div><dt>Total lines</dt><dd>{String(bankStatus.totalLines ?? '')}</dd></div>
          <div><dt>Matched</dt><dd>{String(bankStatus.matchedLines ?? '')}</dd></div>
          <div><dt>Unmatched</dt><dd>{String(bankStatus.unmatchedLines ?? '')}</dd></div>
          <div><dt>Partial</dt><dd>{String(bankStatus.partialLines ?? '')}</dd></div>
          <div><dt>Duplicate</dt><dd>{String(bankStatus.duplicateLines ?? '')}</dd></div>
          <div><dt>Exception</dt><dd>{String(bankStatus.exceptionLines ?? '')}</dd></div>
          <div><dt>Matched amount</dt><dd>{Number(bankStatus.matchedAmountMinorUnits ?? 0).toLocaleString()}</dd></div>
          <div><dt>Unmatched amount</dt><dd>{Number(bankStatus.unmatchedAmountMinorUnits ?? 0).toLocaleString()}</dd></div>
          <div><dt>Result</dt><dd>{Number(bankStatus.totalLines ?? 0) === 0 ? 'No statement data' : bankStatus.isReconciled ? 'Reconciled' : 'Variance found'}</dd></div>
        </dl>
      )}
      {!bankLoading && !bankError && bankLines.length > 0 && <table className="loan-applications-table reconciliation-lines-table">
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
      </table>}
      </div>
    </section>
  </div>;
}
