import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Plus,
  RefreshCw,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { apiGet, apiSend, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { DetailSections } from '../ui/DetailSections';
import { DialogShell } from '../ui/DialogShell';
import { downloadCsv, downloadExcel } from '../ui/download';
import { downloadPdf } from '../ui/downloadPdf';
import { notify } from '../ui/notify';
import { PopupSelect } from '../ui/PopupSelect';
import { SearchableSelect } from '../ui/SearchableSelect';
import { EmptyState, ErrorState, LoadingState } from '../ui/States';
import { useAuth } from '../session/AuthProvider';
import { DEFAULT_SNAPSHOT_TTL_MS, RECONCILE_ADJUSTMENTS_PREFIX, scopedStoragePrefix } from '../session/localCache';
import ReportPage from './ReportPage';
import '../accounts/loan-applications.css';
import './reports.css';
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

type LedgerReconRow = {
  ledgerId: string;
  ledgerCode: string;
  ledgerName: string;
  debitMinorUnits: number;
  creditMinorUnits: number;
  netMinorUnits: number;
  journalNetMinorUnits: number;
  varianceMinorUnits: number;
};

type AdjustmentRow = {
  id: string;
  direction: 'ADD' | 'LESS';
  label: string;
  amount: string;
};

const STORAGE_KEY_PREFIX = 'aimscams.reconcileAdjustments.';

function formatMajor(minorUnits: unknown): string {
  const num = Number(minorUnits);
  if (!Number.isFinite(num)) return '0.00';
  return (num / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatTzsNumber(value: number): string {
  if (!Number.isFinite(value)) return '0.00';
  return value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

type StoredAdjustmentsEnvelope = {
  expiresAt: number;
  rows: AdjustmentRow[];
};

function readStoredAdjustments(scope: string | null, ledgerId: string): AdjustmentRow[] {
  if (!scope || !ledgerId) return [];
  try {
    // Remove legacy unscoped adjustment cache if present.
    window.localStorage.removeItem(`${STORAGE_KEY_PREFIX}${ledgerId}`);
    const raw = window.localStorage.getItem(`${RECONCILE_ADJUSTMENTS_PREFIX}${scope}.${ledgerId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StoredAdjustmentsEnvelope | AdjustmentRow[];
    if (Array.isArray(parsed)) return [];
    if (typeof parsed !== 'object' || parsed === null || typeof parsed.expiresAt !== 'number' || parsed.expiresAt <= Date.now() || !Array.isArray(parsed.rows)) {
      window.localStorage.removeItem(`${RECONCILE_ADJUSTMENTS_PREFIX}${scope}.${ledgerId}`);
      return [];
    }
    return parsed.rows.filter((item): item is AdjustmentRow =>
      typeof item === 'object' && item !== null &&
      typeof item.id === 'string' &&
      (item.direction === 'ADD' || item.direction === 'LESS') &&
      typeof item.label === 'string' &&
      typeof item.amount === 'string');
  } catch {
    return [];
  }
}

function saveStoredAdjustments(scope: string | null, ledgerId: string, rows: AdjustmentRow[]) {
  if (!scope || !ledgerId) return;
  try {
    window.localStorage.removeItem(`${STORAGE_KEY_PREFIX}${ledgerId}`);
    const payload: StoredAdjustmentsEnvelope = { expiresAt: Date.now() + DEFAULT_SNAPSHOT_TTL_MS, rows };
    window.localStorage.setItem(`${RECONCILE_ADJUSTMENTS_PREFIX}${scope}.${ledgerId}`, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors silently
  }
}

export default function ReconciliationReportPage() {
  const { user } = useAuth();
  const storageScope = scopedStoragePrefix(user?.institutionId, user?.id);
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

  // Reconcile Statement & Settings modal state
  const [ledgerRows, setLedgerRows] = useState<LedgerReconRow[]>([]);
  const [showStatementModal, setShowStatementModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [selectedLedgerId, setSelectedLedgerId] = useState('');
  const [adjustments, setAdjustments] = useState<AdjustmentRow[]>([]);
  const [draftDirection, setDraftDirection] = useState<'ADD' | 'LESS'>('ADD');
  const [draftLabel, setDraftLabel] = useState('');
  const [draftAmount, setDraftAmount] = useState('0');

  useEffect(() => {
    void retryToken;
    const controller = new AbortController();
    apiGet<LoanReconciliation>('/api/accounting/loan-reconciliation', controller.signal)
      .then(setLoanReconciliation)
      .catch((error) => { if (!controller.signal.aborted) setLoanReconciliationError(isApiError(error) ? error.message : 'Loan reconciliation could not be loaded.'); })
      .finally(() => { if (!controller.signal.aborted) setLoanReconciliationLoading(false); });
    setSavingsLoading(true);
    setSavingsError(null);
    apiGet<Record<string, unknown>>('/api/accounting/savings-share-reconciliation', controller.signal)
      .then(setSavingsReconciliation)
      .catch((error) => { if (!controller.signal.aborted) setSavingsError(isApiError(error) ? error.message : 'Savings/share reconciliation could not be loaded.'); })
      .finally(() => { if (!controller.signal.aborted) setSavingsLoading(false); });
    setBranchLoading(true);
    setBranchError(null);
    apiGet<Record<string, unknown>>('/api/accounting/branch-consolidation', controller.signal)
      .then(setBranchConsolidation)
      .catch((error) => { if (!controller.signal.aborted) setBranchError(isApiError(error) ? error.message : 'Branch consolidation could not be loaded.'); })
      .finally(() => { if (!controller.signal.aborted) setBranchLoading(false); });
    setCashBankLoading(true);
    setCashBankError(null);
    apiGet<Array<Record<string, unknown>>>('/api/accounting/cash-bank-accounts', controller.signal).then((accounts) => {
      const available = accounts ?? [];
      setCashBankAccounts(available);
      if (available.length > 0) setSelectedCashBankAccountId((current) => available.some((a) => String(a.id ?? '') === current) ? current : String(available[0].id ?? ''));
    }).catch((error) => { if (!controller.signal.aborted) setCashBankError(isApiError(error) ? error.message : 'Cash/bank accounts could not be loaded.'); })
      .finally(() => { if (!controller.signal.aborted) setCashBankLoading(false); });
    apiGet<LedgerReconRow[]>('/api/accounting/reconciliation', controller.signal)
      .then((rows) => {
        if (controller.signal.aborted) return;
        const list = Array.isArray(rows) ? rows : [];
        setLedgerRows(list);
        if (list.length > 0) {
          setSelectedLedgerId((current) => current && list.some((r) => r.ledgerId === current) ? current : list[0].ledgerId);
        }
      })
      .catch(() => { if (!controller.signal.aborted) setLedgerRows([]); });
    return () => controller.abort();
  }, [retryToken]);

  useEffect(() => {
    setAdjustments(readStoredAdjustments(storageScope, selectedLedgerId));
  }, [storageScope, selectedLedgerId]);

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
      apiGet<Record<string, unknown>>(`/api/accounting/bank-reconciliation/status?cashBankAccountId=${selectedCashBankAccountId}`, controller.signal),
      apiGet<Array<Record<string, unknown>>>(`/api/accounting/bank-reconciliation/lines?cashBankAccountId=${selectedCashBankAccountId}`, controller.signal),
    ])
      .then(([status, lines]) => {
        setBankStatus(status);
        setBankLines(lines ?? []);
      })
      .catch((error) => { if (!controller.signal.aborted) setBankError(isApiError(error) ? error.message : 'Bank reconciliation could not be loaded.'); })
      .finally(() => { if (!controller.signal.aborted) setBankLoading(false); });
    return () => controller.abort();
  }, [selectedCashBankAccountId, retryToken]);

  const ledgerSelectOptions = useMemo(
    () => ledgerRows.map((row) => ({ value: row.ledgerId, label: `[${row.ledgerCode}] ${row.ledgerName}` })),
    [ledgerRows],
  );

  const activeLedger = useMemo(
    () => ledgerRows.find((row) => row.ledgerId === selectedLedgerId) ?? null,
    [ledgerRows, selectedLedgerId],
  );

  const unadjustedMajor = activeLedger ? activeLedger.netMinorUnits / 100 : 0;
  const adjustmentDelta = adjustments.reduce((sum, item) => {
    const num = Number(item.amount) || 0;
    return sum + (item.direction === 'ADD' ? num : -num);
  }, 0);
  const adjustedMajor = unadjustedMajor + adjustmentDelta;

  function addAdjustmentRow() {
    const trimmed = draftLabel.trim();
    const numeric = Number(draftAmount);
    if (!trimmed || !Number.isFinite(numeric) || numeric < 0) {
      notify.error({ title: 'Validation error', message: 'Enter an adjustment label and a non-negative amount.' });
      return;
    }
    setAdjustments((current) => [
      ...current,
      { id: `${Date.now()}`, direction: draftDirection, label: trimmed, amount: numeric.toFixed(2) },
    ]);
    setDraftLabel('');
    setDraftAmount('0');
  }

  function removeAdjustmentRow(id: string) {
    setAdjustments((current) => current.filter((item) => item.id !== id));
  }

  function handleSaveSettings() {
    saveStoredAdjustments(storageScope, selectedLedgerId, adjustments);
    notify.success({ title: 'Reconciliation settings saved', message: `Saved ${adjustments.length} adjustment(s) for ${activeLedger?.ledgerName || 'selected ledger'}.` });
    setShowSettingsModal(false);
  }

  function exportReconcileStatement(format: 'pdf' | 'excel' | 'csv') {
    const headers = ['Item', 'Direction', 'Amount (TZS)'];
    const rows: string[][] = [
      [`Unadjusted Closing Balance (${activeLedger ? `${activeLedger.ledgerCode} ${activeLedger.ledgerName}` : 'Ledger'})`, 'BASE', formatTzsNumber(unadjustedMajor)],
      ...adjustments.map((row) => [row.label, row.direction, `${row.direction === 'ADD' ? '+' : '-'}${formatTzsNumber(Number(row.amount) || 0)}`]),
      ['Adjusted Closing Balance', 'TOTAL', formatTzsNumber(adjustedMajor)],
    ];
    if (format === 'pdf') downloadPdf('reconcile-statement', headers, rows);
    else if (format === 'excel') downloadExcel('reconcile-statement.xls', headers, rows);
    else downloadCsv('reconcile-statement.csv', headers, rows);
  }

  const runAutoMatch = async () => {
    try {
      const res = await apiSend<{ matched: number }>('POST', '/api/accounting/bank-reconciliation/auto-match');
      const message = `Auto-match completed: ${res?.matched ?? 0} matched.`;
      setBankActionMessage(message);
      notify.success({ title: 'Bank auto-match completed', message });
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

  return (
    <div className="reconciliation-page">
      <div className="shell-heading loans-page-heading">
        <div>
          <h1>
            <CheckCircle2 className="loans-title-icon" size={22} aria-hidden="true" />
            Ledger Reconciliation
          </h1>
          <p className="accounting-heading-sub">Subledger, general ledger, and bank reconciliation overview</p>
        </div>
        <div className="panel-actions report-panel-actions">
          <ActionButton
            type="button"
            icon={<FileText />}
            className="accounts-outline-action"
            onClick={() => setShowStatementModal(true)}
          >
            Reconcile Statement
          </ActionButton>
          <ActionButton
            type="button"
            icon={<Settings />}
            className="accounts-outline-action"
            onClick={() => setShowSettingsModal(true)}
          >
            Reconciliation Settings
          </ActionButton>
        </div>
      </div>

      <ReportPage
        title="Ledger Reconciliation"
        hideHeader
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
        <header className="shell-panel-header">
          <h2>Loan subledger to journal</h2>
          {!loanReconciliationLoading && !loanReconciliationError && loanReconciliation?.hasSourceData && (
            <span className={`loan-status-pill ${loanReconciliation.isReconciled ? 'is-active' : 'is-rejected'}`}>
              {loanReconciliation.isReconciled ? 'Reconciled' : 'Variance found'}
            </span>
          )}
        </header>
        <div className="reconciliation-section-content">
          {loanReconciliationLoading ? <LoadingState label="Loading loan reconciliation…" />
            : loanReconciliationError ? <ErrorState message={loanReconciliationError} onRetry={() => setRetryToken((value) => value + 1)} />
              : !loanReconciliation?.hasSourceData ? <EmptyState title="No loan posting data to reconcile" description="Loan and journal totals appear after loan transactions have posted." />
                : (<DetailSections sections={[{
                  title: 'Loan reconciliation (TZS)',
                  fields: [
                    { label: 'Loan accounts', value: loanReconciliation.loanAccountCount },
                    { label: 'Principal subledger', value: formatMajor(loanReconciliation.principalSubledgerMinorUnits) },
                    { label: 'Principal journal', value: formatMajor(loanReconciliation.principalJournalMinorUnits) },
                    { label: 'Principal variance', value: formatMajor(loanReconciliation.principalVarianceMinorUnits) },
                    { label: 'Provision subledger', value: formatMajor(loanReconciliation.provisionSubledgerMinorUnits) },
                    { label: 'Provision liability journal', value: formatMajor(loanReconciliation.provisionLiabilityJournalMinorUnits) },
                    { label: 'Provision variance', value: formatMajor(loanReconciliation.provisionVarianceMinorUnits) },
                    { label: 'Accrued interest subledger', value: formatMajor(loanReconciliation.accruedInterestSubledgerMinorUnits) },
                    { label: 'Interest receivable journal', value: formatMajor(loanReconciliation.accruedInterestJournalMinorUnits) },
                    { label: 'Accrued interest variance', value: formatMajor(loanReconciliation.accruedInterestVarianceMinorUnits) },
                    { label: 'Written-off principal subledger', value: formatMajor(loanReconciliation.writtenOffPrincipalSubledgerMinorUnits) },
                    { label: 'Written-off principal journal', value: formatMajor(loanReconciliation.writtenOffPrincipalJournalMinorUnits) },
                    { label: 'Written-off principal variance', value: formatMajor(loanReconciliation.writtenOffPrincipalVarianceMinorUnits) },
                    { label: 'Post-write-off recoveries subledger', value: formatMajor(loanReconciliation.recoveredAfterWriteOffSubledgerMinorUnits) },
                    { label: 'Recovery income journal', value: formatMajor(loanReconciliation.recoveredAfterWriteOffJournalMinorUnits) },
                    { label: 'Recovery variance', value: formatMajor(loanReconciliation.recoveredAfterWriteOffVarianceMinorUnits) },
                    { label: 'Result', value: loanReconciliation.isReconciled ? 'Reconciled' : 'Variance found' },
                  ],
                }]} />)}
        </div>
      </section>

      <section className="shell-panel reconciliation-section" aria-label="Savings and share reconciliation">
        <header className="shell-panel-header">
          <h2>Savings and share reconciliation</h2>
          {!savingsLoading && !savingsError && Boolean(savingsReconciliation?.hasSourceData) && (
            <span className={`loan-status-pill ${savingsReconciliation?.isReconciled ? 'is-active' : 'is-rejected'}`}>
              {savingsReconciliation?.isReconciled ? 'Reconciled' : 'Variance or mapping issue'}
            </span>
          )}
        </header>
        <div className="reconciliation-section-content">
          {savingsLoading ? <LoadingState label="Loading savings and share reconciliation…" />
            : savingsError ? <ErrorState message={savingsError} onRetry={() => setRetryToken((value) => value + 1)} />
              : !savingsReconciliation?.hasSourceData
                ? <EmptyState title="No savings/share balances to reconcile" description="A result will appear when account balances or control-ledger activity exist." />
                : (
                  <dl className="loan-reconciliation-summary">
                    <div><dt>Total GL net (TZS)</dt><dd>{formatMajor(savingsReconciliation.totalGlNetMinorUnits)}</dd></div>
                    <div><dt>Total subsidiary balance (TZS)</dt><dd>{formatMajor(savingsReconciliation.totalSubsidiaryBalanceMinorUnits)}</dd></div>
                    <div><dt>Total variance (TZS)</dt><dd>{formatMajor(savingsReconciliation.totalVarianceMinorUnits)}</dd></div>
                    <div><dt>Result</dt><dd><span className={`loan-status-pill ${savingsReconciliation.isReconciled ? 'is-active' : 'is-rejected'}`}>{savingsReconciliation.isReconciled ? 'Reconciled' : 'Variance or mapping issue'}</span></dd></div>
                    <div><dt>Ledger mappings</dt><dd>{(Array.isArray(savingsReconciliation.items) ? savingsReconciliation.items as Array<Record<string, unknown>> : []).map((item) => `${String(item.productName ?? '')}: ${String(item.ledgerMappingStatus ?? 'Unknown')}`).join('; ')}</dd></div>
                  </dl>
                )}
        </div>
      </section>

      <section className="shell-panel reconciliation-section" aria-label="Branch consolidation">
        <header className="shell-panel-header"><h2>Branch consolidation</h2></header>
        <div className="reconciliation-section-content">
          {branchLoading ? <LoadingState label="Loading branch consolidation…" />
            : branchError ? <ErrorState message={branchError} onRetry={() => setRetryToken((value) => value + 1)} />
              : Number(branchConsolidation?.consolidatedTransactionCount ?? 0) === 0
                ? <EmptyState title="No posted journal activity to consolidate" description="Branch totals appear after transactions have posted." />
                : branchConsolidation ? (
                  <dl className="loan-reconciliation-summary">
                    <div><dt>Consolidated transactions</dt><dd>{String(branchConsolidation.consolidatedTransactionCount ?? '')}</dd></div>
                    <div><dt>Consolidated debit (TZS)</dt><dd>{formatMajor(branchConsolidation.consolidatedDebitMinorUnits)}</dd></div>
                    <div><dt>Consolidated credit (TZS)</dt><dd>{formatMajor(branchConsolidation.consolidatedCreditMinorUnits)}</dd></div>
                    <div><dt>Net (TZS)</dt><dd>{formatMajor(branchConsolidation.consolidatedNetMinorUnits)}</dd></div>
                  </dl>
                ) : <ErrorState message="Branch consolidation returned no result." onRetry={() => setRetryToken((value) => value + 1)} />}
        </div>
      </section>

      <section className="shell-panel reconciliation-section" aria-label="Bank and teller reconciliation">
        <header className="shell-panel-header"><h2>Bank and teller reconciliation</h2></header>
        <div className="reconciliation-section-content">
          <div className="reconciliation-controls">
            <label htmlFor="cashBankSelect">Cash/bank account</label>
            {cashBankLoading ? <LoadingState label="Loading cash/bank accounts…" />
              : cashBankError ? <ErrorState message={cashBankError} onRetry={() => setRetryToken((value) => value + 1)} />
                : cashBankAccounts.length === 0 ? <EmptyState title="No cash/bank accounts configured" />
                  : (
                    <>
                      <SearchableSelect id="cashBankSelect" aria-label="Cash or bank account" value={selectedCashBankAccountId} options={cashBankAccounts.map((a) => ({ value: String(a.id), label: String(a.name ?? a.accountNumber ?? a.id) }))} onChange={setSelectedCashBankAccountId} />
                      <ActionButton type="button" icon={<RefreshCw />} className="button-primary" onClick={runAutoMatch} disabled={!selectedCashBankAccountId || bankLoading}>Run auto-match</ActionButton>
                    </>
                  )}
          </div>
          {bankActionMessage && <p className="reconciliation-action-message" role="status">{bankActionMessage}</p>}
          {bankLoading ? <LoadingState label="Loading bank reconciliation…" />
            : bankError ? <ErrorState message={bankError} onRetry={() => setRetryToken((value) => value + 1)} />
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
                    <div><dt>Matched amount (TZS)</dt><dd>{formatMajor(bankStatus.matchedAmountMinorUnits)}</dd></div>
                    <div><dt>Unmatched amount (TZS)</dt><dd>{formatMajor(bankStatus.unmatchedAmountMinorUnits)}</dd></div>
                    <div><dt>Result</dt><dd><span className={`loan-status-pill ${Number(bankStatus.totalLines ?? 0) === 0 ? 'is-neutral' : bankStatus.isReconciled ? 'is-active' : 'is-rejected'}`}>{Number(bankStatus.totalLines ?? 0) === 0 ? 'No statement data' : bankStatus.isReconciled ? 'Reconciled' : 'Variance found'}</span></dd></div>
                  </dl>
                )}
          {!bankLoading && !bankError && bankLines.length > 0 && (
            <table className="loan-applications-table reconciliation-lines-table">
              <caption className="visually-hidden">Bank statement reconciliation lines</caption>
              <thead><tr><th>Date</th><th>Reference</th><th className="loan-money-cell">Amount (TZS)</th><th>Status</th></tr></thead>
              <tbody>
                {bankLines.map((line) => (
                  <tr key={String(line.id)}>
                    <td>{String(line.valueDate ?? '')}</td>
                    <td>{String(line.reference ?? '')}</td>
                    <td className="loan-money-cell">{formatMajor(line.amountMinorUnits)}</td>
                    <td><span className={`loan-status-pill ${String(line.status ?? '').toUpperCase() === 'MATCHED' ? 'is-active' : 'is-pending'}`}>{String(line.status ?? '')}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Reconcile Statement Modal */}
      <DialogShell
        title="Reconcile Statement"
        open={showStatementModal}
        onClose={() => setShowStatementModal(false)}
        className="reconcile-statement-dialog"
        footer={(
          <>
            <ActionButton type="button" icon={<Settings />} className="button-secondary" onClick={() => { setShowStatementModal(false); setShowSettingsModal(true); }}>
              Reconciliation Settings
            </ActionButton>
            <ActionButton type="button" icon={<X />} className="button-secondary" onClick={() => setShowStatementModal(false)}>
              Close
            </ActionButton>
          </>
        )}
      >
        <div className="reconcile-modal-body">
          <div className="reconcile-modal-toolbar">
            <PopupSelect
              ariaLabel="Ledger Account"
              label="Ledger Account"
              value={selectedLedgerId}
              options={ledgerSelectOptions.length > 0 ? ledgerSelectOptions : [{ value: '', label: 'No ledgers loaded' }]}
              onChange={setSelectedLedgerId}
              floatingMenu
            />
            <div className="reconcile-export-row">
              <ActionButton type="button" icon={<FileText />} className="button-secondary" onClick={() => exportReconcileStatement('pdf')} disabled={!activeLedger}>PDF</ActionButton>
              <ActionButton type="button" icon={<FileSpreadsheet />} className="button-secondary" onClick={() => exportReconcileStatement('excel')} disabled={!activeLedger}>Excel</ActionButton>
              <ActionButton type="button" icon={<Download />} className="button-secondary" onClick={() => exportReconcileStatement('csv')} disabled={!activeLedger}>CSV</ActionButton>
            </div>
          </div>

          <div className="reconcile-statement-card">
            <div className="reconcile-statement-head">
              <strong>{activeLedger ? `CASH BOOK: ${activeLedger.ledgerName.toUpperCase()}` : 'SELECT LEDGER ACCOUNT'}</strong>
              <span>TZS</span>
            </div>
            <div className="reconcile-balance-row">
              <span className="reconcile-balance-label">UNADJUSTED CLOSING BALANCE</span>
              <span className="reconcile-balance-sub">Balance as per Ledger</span>
              <span className="reconcile-balance-pill is-unadjusted">{formatTzsNumber(unadjustedMajor)}</span>
            </div>
            {adjustments.length > 0 && (
              <div className="reconcile-adjustments-list">
                {adjustments.map((item) => (
                  <div key={item.id} className="reconcile-adjustment-item">
                    <span className={`loan-status-pill ${item.direction === 'ADD' ? 'is-active' : 'is-rejected'}`}>{item.direction}</span>
                    <span>{item.label}</span>
                    <strong>{item.direction === 'ADD' ? '+' : '-'}{formatTzsNumber(Number(item.amount) || 0)}</strong>
                  </div>
                ))}
              </div>
            )}
            <div className="reconcile-balance-row">
              <span className="reconcile-balance-label">ADJUSTED CLOSING BALANCE</span>
              <span className="reconcile-balance-sub">After {adjustments.length} adjustment(s)</span>
              <span className="reconcile-balance-pill is-adjusted">{formatTzsNumber(adjustedMajor)}</span>
            </div>
          </div>
        </div>
      </DialogShell>

      {/* Reconciliation Settings Modal */}
      <DialogShell
        title="Reconcile Statement Settings"
        open={showSettingsModal}
        onClose={() => setShowSettingsModal(false)}
        className="reconcile-settings-dialog"
        footer={(
          <>
            <ActionButton type="button" icon={<X />} className="button-secondary" onClick={() => setShowSettingsModal(false)}>
              Cancel
            </ActionButton>
            <ActionButton type="button" icon={<CheckCircle2 />} className="button-primary" onClick={handleSaveSettings} disabled={!selectedLedgerId}>
              Submit
            </ActionButton>
          </>
        )}
      >
        <div className="reconcile-modal-body">
          <PopupSelect
            ariaLabel="Ledger Account"
            label="Ledger Account"
            value={selectedLedgerId}
            options={ledgerSelectOptions.length > 0 ? ledgerSelectOptions : [{ value: '', label: 'No ledgers loaded' }]}
            onChange={setSelectedLedgerId}
            floatingMenu
          />
          <p className="reconcile-settings-title">Statement Reconciliation Adjustments</p>
          <div className="reconcile-settings-add-row">
            <PopupSelect
              ariaLabel="Adjustment direction"
              value={draftDirection}
              options={[
                { value: 'ADD', label: 'Add' },
                { value: 'LESS', label: 'Less' },
              ]}
              onChange={(value) => setDraftDirection(value as 'ADD' | 'LESS')}
              floatingMenu
            />
            <input
              type="text"
              placeholder="Please enter label"
              aria-label="Adjustment label"
              value={draftLabel}
              onChange={(e) => setDraftLabel(e.target.value)}
            />
            <input
              type="number"
              step="0.01"
              min="0"
              aria-label="Adjustment amount"
              value={draftAmount}
              onChange={(e) => setDraftAmount(e.target.value)}
            />
            <button type="button" className="reconcile-add-btn" aria-label="Add adjustment row" onClick={addAdjustmentRow}>
              <Plus size={16} aria-hidden="true" />
            </button>
          </div>
          {adjustments.length > 0 && (
            <div className="reconcile-adjustments-list">
              {adjustments.map((item) => (
                <div key={item.id} className="reconcile-adjustment-item is-editable">
                  <span className={`loan-status-pill ${item.direction === 'ADD' ? 'is-active' : 'is-rejected'}`}>{item.direction}</span>
                  <span>{item.label}</span>
                  <strong>{formatTzsNumber(Number(item.amount) || 0)}</strong>
                  <button type="button" className="reconcile-remove-btn" aria-label={`Remove ${item.label}`} onClick={() => removeAdjustmentRow(item.id)}>
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </DialogShell>
    </div>
  );
}
