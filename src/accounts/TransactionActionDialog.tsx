import { useEffect, useRef, useState } from 'react';
import { Check, Undo2, X } from 'lucide-react';
import { isApiError } from '../api/client';
import {
  approveTransaction,
  getJournalLines,
  getReconciliation,
  newIdempotencyKey,
  rejectTransaction,
  reverseTransaction,
  type JournalLineView,
  type LedgerBalanceView,
  type TransactionStatus,
  type TransactionView,
} from '../api/transactions';
import { useAuth } from '../session/AuthProvider';
import { ActionButton } from '../ui/ActionButton';
import { DialogShell } from '../ui/DialogShell';
import { notify } from '../ui/notify';
import { formatDateTime as formatSharedDateTime } from '../ui/format';
import { DetailSections } from '../ui/DetailSections';
import { ErrorState, LoadingState } from '../ui/States';
import './transaction-workflow.css';

export type TransactionActionKind = 'approve' | 'reject' | 'reverse';

type PermissionCheck = (permission: string | null | undefined) => boolean;

const STATUS_LABELS: Record<TransactionStatus, string> = {
  DRAFT: 'Draft',
  PENDING_APPROVAL: 'Pending approval',
  POSTED: 'Posted',
  REJECTED: 'Rejected',
  REVERSED: 'Reversed',
};

const ACTION_LABELS: Record<TransactionActionKind, string> = {
  approve: 'Approve',
  reject: 'Reject with reason',
  reverse: 'Request reversal',
};

export const TRANSACTION_STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'PENDING_APPROVAL', label: 'Pending approval' },
  { value: 'POSTED', label: 'Posted' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'REVERSED', label: 'Reversed' },
] as const;

export const TRANSACTION_TYPES = [
  'Shares Deposit',
  'Shares Withdrawal',
  'Savings Deposit',
  'Savings Withdrawal',
  'Loan Repayment',
  'Disburse Loan',
  'Loan Provision',
  'Loan Provision Release',
  'Loan Interest Accrual',
  'Loan Interest Suspense',
  'Loan Interest Restore',
  'Loan Write Off',
  'Loan Recovery',
  'Apply Fee / Penalty',
  'Reverse Fee/Penalty',
  'Loan Application Fee',
  'Error Correction',
  'Journal Entry',
  'Expense Posting',
  'Income Posting',
  'Fee Application',
  'Penalty Application',
  'Reversal',
  'Adjustment',
  'Correction',
  'Till Opening',
  'Till Closing',
  'Till Transfer',
  'Cash Deposit',
  'Cash Withdrawal',
  'Bulk Savings Deposit',
  'Bulk Loan Repayment',
] as const;

export function transactionStatusLabel(status: string): string {
  return STATUS_LABELS[status as TransactionStatus] ?? status;
}

export function transactionActionLabel(kind: TransactionActionKind): string {
  return ACTION_LABELS[kind];
}

export function formatMinorUnits(value: number): string {
  if (!Number.isFinite(value)) return '—';
  return (value / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatDateTime(value: string | null): string {
  if (!value) return '—';
  const formatted = formatSharedDateTime(value);
  return formatted === 'N/A' ? '—' : formatted;
}

export function matchesTransactionSearch(transaction: TransactionView, search: string): boolean {
  const term = search.trim().toLocaleLowerCase();
  if (!term) return true;
  return [
    transaction.number,
    transaction.type,
    transaction.category,
    transaction.status,
    transaction.reference,
    transaction.sourceReference,
    transaction.narration,
    transaction.makerUserId,
  ].some((value) => value.toLocaleLowerCase().includes(term));
}

export function availableTransactionActions(
  transaction: TransactionView,
  can: PermissionCheck,
  userId: string | null,
): TransactionActionKind[] {
  const actions: TransactionActionKind[] = [];
  const isOwnTransaction = Boolean(userId) && transaction.makerUserId === userId;
  if (can('transactions.approve') && transaction.status === 'PENDING_APPROVAL' && !isOwnTransaction) {
    actions.push('approve', 'reject');
  }
  if (can('transactions.reverse') && transaction.status === 'POSTED' && !transaction.reversedById) {
    actions.push('reverse');
  }
  return actions;
}

export function useTransactionRows(key: string, load: () => Promise<readonly TransactionView[]>) {
  const [rows, setRows] = useState<readonly TransactionView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    // key and reloadToken are intentional refetch triggers for the supplied loader.
    void key;
    void reloadToken;
    let active = true;
    setLoading(true);
    setError(null);
    setForbidden(false);
    loadRef.current()
      .then((payload) => { if (active) setRows(payload); })
      .catch((cause: unknown) => {
        if (!active) return;
        setForbidden(isApiError(cause) && cause.status === 403);
        setError(cause instanceof Error ? cause.message : 'The list could not be loaded.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [key, reloadToken]);

  return {
    rows,
    loading,
    error,
    forbidden,
    reload: () => setReloadToken((value) => value + 1),
  };
}

type ActionDialogProps = {
  kind: TransactionActionKind;
  transaction: TransactionView;
  onClose: () => void;
  onComplete: (transaction: TransactionView) => void;
};

export function TransactionActionDialog({ kind, transaction, onClose, onComplete }: ActionDialogProps) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  function close() {
    if (!saving) onClose();
  }

  async function confirm() {
    const trimmed = reason.trim();
    if (!trimmed) {
      setError('Enter a reason.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const updated = kind === 'approve'
        ? await approveTransaction(transaction.id, trimmed)
        : kind === 'reject'
          ? await rejectTransaction(transaction.id, trimmed)
          : await reverseTransaction(transaction.id, trimmed, newIdempotencyKey('reversal'));
      onComplete(updated);
      const label = kind === 'approve' ? 'Transaction approved' : kind === 'reject' ? 'Transaction rejected' : 'Transaction reversed';
      notify.success({ title: label, message: `Reference ${updated.number || transaction.number} updated.` });
    } catch (cause: unknown) {
      const msg = cause instanceof Error ? cause.message : 'The action could not be completed.';
      setError(msg);
      notify.error({ title: 'Action failed', message: msg });
    } finally {
      setSaving(false);
    }
  }

  return (
    <DialogShell
      title={ACTION_LABELS[kind]}
      open
      onClose={close}
      className="transaction-workflow-action"
      footer={
        <>
          <ActionButton type="button" icon={<X />} className="button-secondary" disabled={saving} onClick={close}>Cancel</ActionButton>
          <ActionButton
            type="button"
            icon={kind === 'approve' ? <Check /> : kind === 'reverse' ? <Undo2 /> : <X />}
            className="button-primary"
            disabled={saving || !reason.trim()}
            onClick={() => { void confirm(); }}
          >
            {saving ? 'Working…' : ACTION_LABELS[kind]}
          </ActionButton>
        </>
      }
    >
      <DetailSections sections={[{
        title: 'Transaction',
        fields: [
          { label: 'Transaction', value: transaction.number },
          { label: 'Status', value: transactionStatusLabel(transaction.status) },
          { label: 'Amount', value: `${formatMinorUnits(transaction.amountMinorUnits)} ${transaction.currency}` },
        ],
      }]} />
      <label className="transaction-action-field" htmlFor="transaction-action-reason">
        <span>Reason *</span>
        <textarea
          id="transaction-action-reason"
          value={reason}
          onChange={(event) => { setReason(event.target.value); setError(null); }}
          disabled={saving}
          required
        />
      </label>
      {error && <p className="form-error" role="alert">{error}</p>}
    </DialogShell>
  );
}

type JournalState = {
  loading: boolean;
  error: string | null;
  forbidden: boolean;
  lines: readonly JournalLineView[];
};

type ReconciliationState = {
  loading: boolean;
  error: string | null;
  forbidden: boolean;
  rows: readonly LedgerBalanceView[];
};

type DetailDialogProps = {
  transaction: TransactionView;
  onClose: () => void;
  onAction: (kind: TransactionActionKind) => void;
};

export function TransactionDetailDialog({ transaction, onClose, onAction }: DetailDialogProps) {
  const { can, user } = useAuth();
  const canViewAccounting = can('accounting.view');
  const posted = transaction.status === 'POSTED' || transaction.status === 'REVERSED';
  const [journal, setJournal] = useState<JournalState>({
    loading: posted && canViewAccounting,
    error: null,
    forbidden: false,
    lines: [],
  });
  const [reconciliation, setReconciliation] = useState<ReconciliationState>({
    loading: canViewAccounting,
    error: null,
    forbidden: false,
    rows: [],
  });
  const [journalReloadToken, setJournalReloadToken] = useState(0);
  const [reconciliationReloadToken, setReconciliationReloadToken] = useState(0);

  useEffect(() => {
    void journalReloadToken;
    if (!posted || !canViewAccounting) {
      setJournal({ loading: false, error: null, forbidden: false, lines: [] });
      return;
    }
    let active = true;
    setJournal({ loading: true, error: null, forbidden: false, lines: [] });
    getJournalLines({ transactionId: transaction.id, take: 1000 })
      .then((lines) => {
        // The endpoint returns institution lines; match on the persisted transaction number.
        if (active) setJournal({
          loading: false,
          error: null,
          forbidden: false,
          lines: lines.filter((line) => line.transactionNumber === transaction.number),
        });
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setJournal({
          loading: false,
          error: cause instanceof Error ? cause.message : 'Journal entries could not be loaded.',
          forbidden: isApiError(cause) && cause.status === 403,
          lines: [],
        });
      });
    return () => { active = false; };
  }, [transaction.id, transaction.number, posted, canViewAccounting, journalReloadToken]);

  useEffect(() => {
    void reconciliationReloadToken;
    if (!canViewAccounting) {
      setReconciliation({ loading: false, error: null, forbidden: false, rows: [] });
      return;
    }
    let active = true;
    setReconciliation({ loading: true, error: null, forbidden: false, rows: [] });
    getReconciliation()
      .then((rows) => { if (active) setReconciliation({ loading: false, error: null, forbidden: false, rows }); })
      .catch((cause: unknown) => {
        if (!active) return;
        setReconciliation({
          loading: false,
          error: cause instanceof Error ? cause.message : 'Reconciliation could not be loaded.',
          forbidden: isApiError(cause) && cause.status === 403,
          rows: [],
        });
      });
    return () => { active = false; };
  }, [canViewAccounting, reconciliationReloadToken]);

  const actions = availableTransactionActions(transaction, can, user?.id ?? null);

  return (
    <DialogShell
      title={`Transaction ${transaction.number}`}
      open
      onClose={onClose}
      className="transaction-workflow-detail"
      footer={
        <>
          <ActionButton type="button" icon={<X />} className="button-secondary" onClick={onClose}>Close</ActionButton>
          {actions.includes('approve') && (
            <ActionButton type="button" icon={<Check />} className="button-primary" onClick={() => onAction('approve')}>Approve</ActionButton>
          )}
          {actions.includes('reject') && (
            <ActionButton type="button" icon={<X />} className="button-secondary" onClick={() => onAction('reject')}>Reject with reason</ActionButton>
          )}
          {actions.includes('reverse') && (
            <ActionButton type="button" icon={<Undo2 />} className="button-secondary" onClick={() => onAction('reverse')}>Request reversal</ActionButton>
          )}
        </>
      }
    >
      <dl className="transaction-detail-fields">
        <div><dt>Number</dt><dd>{transaction.number}</dd></div>
        <div><dt>Status</dt><dd>{transactionStatusLabel(transaction.status)}</dd></div>
        <div><dt>Type</dt><dd>{transaction.type}</dd></div>
        <div><dt>Category</dt><dd>{transaction.category}</dd></div>
        <div><dt>Amount</dt><dd>{formatMinorUnits(transaction.amountMinorUnits)} {transaction.currency}</dd></div>
        <div><dt>Fee</dt><dd>{formatMinorUnits(transaction.feeMinorUnits)} {transaction.currency}</dd></div>
        <div><dt>Tax</dt><dd>{formatMinorUnits(transaction.taxMinorUnits)} {transaction.currency}</dd></div>
        <div><dt>Value date</dt><dd>{transaction.valueDate || '—'}</dd></div>
        <div><dt>Reference</dt><dd>{transaction.reference || '—'}</dd></div>
        <div><dt>Source reference</dt><dd>{transaction.sourceReference || '—'}</dd></div>
        <div><dt>Narration</dt><dd>{transaction.narration || '—'}</dd></div>
        <div><dt>Created</dt><dd>{formatDateTime(transaction.createdAt)}</dd></div>
        <div><dt>Maker ID</dt><dd>{transaction.makerUserId || '—'}</dd></div>
        <div><dt>Checker ID</dt><dd>{transaction.checkerUserId ?? '—'}</dd></div>
        <div><dt>Posted at</dt><dd>{formatDateTime(transaction.postedAt)}</dd></div>
        <div><dt>Reversal of</dt><dd>{transaction.reversalOfId ?? '—'}</dd></div>
      </dl>

      <section className="transaction-detail-section" aria-labelledby="transaction-journal-heading">
        <h3 id="transaction-journal-heading">Journal lines</h3>
        {!canViewAccounting ? (
          <p className="transaction-detail-note">Journal entries require accounting view access.</p>
        ) : !posted ? (
          <p className="transaction-detail-note">No posted journal entries for this status.</p>
        ) : journal.loading ? (
          <LoadingState label="Loading journal lines…" />
        ) : journal.forbidden ? (
          <ErrorState message={journal.error ?? 'Journal entries require accounting view access.'} onRetry={() => setJournalReloadToken((value) => value + 1)} />
        ) : journal.error ? (
          <ErrorState message={journal.error} onRetry={() => setJournalReloadToken((value) => value + 1)} />
        ) : journal.lines.length === 0 ? (
          <p className="transaction-detail-note">No journal entries were returned for this transaction.</p>
        ) : (
          <div className="transaction-table-scroll">
            <table className="transaction-detail-table">
              <thead>
                <tr>
                  <th scope="col">Entry</th>
                  <th scope="col">Posting date</th>
                  <th scope="col">Ledger</th>
                  <th scope="col">Debit</th>
                  <th scope="col">Credit</th>
                  <th scope="col">Memo</th>
                </tr>
              </thead>
              <tbody>
                {journal.lines.map((line) => (
                  <tr key={line.id}>
                    <td>{line.entryNumber}</td>
                    <td>{line.postingDate}</td>
                    <td>{line.ledgerCode} · {line.ledgerName}</td>
                    <td className="transaction-number-cell">{formatMinorUnits(line.debitMinorUnits)}</td>
                    <td className="transaction-number-cell">{formatMinorUnits(line.creditMinorUnits)}</td>
                    <td>{line.memo || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {canViewAccounting && (
        <section className="transaction-detail-section" aria-labelledby="transaction-reconciliation-heading">
          <h3 id="transaction-reconciliation-heading">Reconciliation</h3>
          {reconciliation.loading ? (
            <LoadingState label="Loading reconciliation…" />
          ) : reconciliation.forbidden ? (
            <ErrorState message={reconciliation.error ?? 'Reconciliation requires accounting view access.'} onRetry={() => setReconciliationReloadToken((value) => value + 1)} />
          ) : reconciliation.error ? (
            <ErrorState message={reconciliation.error} onRetry={() => setReconciliationReloadToken((value) => value + 1)} />
          ) : reconciliation.rows.length === 0 ? (
            <p className="transaction-detail-note">No ledger balances are available.</p>
          ) : (
            <div className="transaction-table-scroll">
              <table className="transaction-detail-table">
                <thead>
                  <tr>
                    <th scope="col">Ledger</th>
                    <th scope="col">Debit</th>
                    <th scope="col">Credit</th>
                    <th scope="col">Net</th>
                    <th scope="col">Journal net</th>
                    <th scope="col">Variance</th>
                  </tr>
                </thead>
                <tbody>
                  {reconciliation.rows.map((row) => (
                    <tr key={row.ledgerId}>
                      <td>{row.ledgerCode} · {row.ledgerName}</td>
                      <td className="transaction-number-cell">{formatMinorUnits(row.debitMinorUnits)}</td>
                      <td className="transaction-number-cell">{formatMinorUnits(row.creditMinorUnits)}</td>
                      <td className="transaction-number-cell">{formatMinorUnits(row.netMinorUnits)}</td>
                      <td className="transaction-number-cell">{formatMinorUnits(row.journalNetMinorUnits)}</td>
                      <td className="transaction-number-cell">{formatMinorUnits(row.varianceMinorUnits)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </DialogShell>
  );
}
