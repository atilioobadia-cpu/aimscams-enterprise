import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, CheckCircle2, Inbox, RefreshCw, RotateCcw, Send, Smartphone, XCircle } from 'lucide-react';
import { apiGet, apiGetCached, apiSend, isApiError } from '../api/client';
import { useAuth } from '../session/AuthProvider';
import { ActionButton } from '../ui/ActionButton';
import { PageHeader } from '../ui/PageHeader';
import { PageTabs } from '../ui/PageTabs';
import { PopupSelect } from '../ui/PopupSelect';
import { RecordDetailModal } from '../ui/RecordDetailModal';
import { clickableRowProps } from '../ui/rowClick';
import { SearchableSelect } from '../ui/SearchableSelect';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { notify } from '../ui/notify';
import '../settings/branches.css';
import './account-forms.css';

type MomoTab = 'collections' | 'disbursements' | 'outbox';

type MobileMoneyTxRow = {
  id: string;
  provider: string;
  internalReference: string;
  providerReference: string | null;
  phoneNumber: string;
  amountMinorUnits: number;
  currency: string;
  targetType: string;
  status: string;
  failureReason: string | null;
  createdAt: string;
  completedAt: string | null;
};

type OutboxMessageRow = {
  id: string;
  channel: string;
  eventType: string;
  recipient: string;
  status: string;
  attemptCount: number;
  maxAttempts: number;
  lastError: string | null;
  createdAt: string;
};

type SavingsOption = { id: string; accountNumber: string; status: string };
type LoanOption = { id: string; accountNumber: string; status: string };

const TABS = [
  { value: 'collections', label: 'Collections', icon: Smartphone },
  { value: 'disbursements', label: 'Disbursements', icon: ArrowUpRight },
  { value: 'outbox', label: 'Outbox queue', icon: Inbox },
] as const;

function formatTzs(minorUnits: number): string {
  return `TZS ${(minorUnits / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function MobileMoneyOutboxPage() {
  const { can } = useAuth();
  const canInitiate = can('transactions.create');
  const canViewOutbox = can('accounting.view');
  const canRetryOutbox = can('accounting.entries.create');

  const [tab, setTab] = useState<MomoTab>('collections');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);

  const [transactions, setTransactions] = useState<MobileMoneyTxRow[]>([]);
  const [savings, setSavings] = useState<SavingsOption[]>([]);
  const [loans, setLoans] = useState<LoanOption[]>([]);

  const [phoneNumber, setPhoneNumber] = useState('');
  const [amountText, setAmountText] = useState('');
  const [targetType, setTargetType] = useState<'SAVINGS' | 'LOAN'>('SAVINGS');
  const [savingsAccountId, setSavingsAccountId] = useState('');
  const [loanAccountId, setLoanAccountId] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [payoutPhone, setPayoutPhone] = useState('');
  const [payoutAmountText, setPayoutAmountText] = useState('');
  const [payoutLoanId, setPayoutLoanId] = useState('');
  const [payoutDescription, setPayoutDescription] = useState('');
  const [simulatingId, setSimulatingId] = useState<string | null>(null);

  const [outboxStatusFilter, setOutboxStatusFilter] = useState('');
  const [outboxRows, setOutboxRows] = useState<OutboxMessageRow[]>([]);
  const [loadingOutbox, setLoadingOutbox] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [viewingTx, setViewingTx] = useState<MobileMoneyTxRow | null>(null);
  const [viewingMsg, setViewingMsg] = useState<OutboxMessageRow | null>(null);

  const controllerRef = useRef<AbortController | null>(null);
  const savingsLoadedRef = useRef(false);
  const loansLoadedRef = useRef(false);

  const loadCollections = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const rows = await apiGet<MobileMoneyTxRow[]>('/api/mobile-money/transactions?limit=100', controller.signal);
      if (controller.signal.aborted) return;
      setTransactions(Array.isArray(rows) ? rows : []);
    } catch (cause) {
      if (controller.signal.aborted) return;
      if (isApiError(cause) && cause.status === 403) setForbidden(true);
      else setError(isApiError(cause) ? cause.message : 'Could not load mobile-money transactions.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!canInitiate) return;
    if (tab === 'collections' && targetType === 'SAVINGS' && !savingsLoadedRef.current) {
      savingsLoadedRef.current = true;
      apiGetCached<SavingsOption[]>('/api/access/savings-accounts', 60_000)
        .then((rows) => setSavings(Array.isArray(rows) ? rows : []))
        .catch(() => { savingsLoadedRef.current = false; });
    }
    if ((targetType === 'LOAN' || tab === 'disbursements') && !loansLoadedRef.current) {
      loansLoadedRef.current = true;
      apiGetCached<LoanOption[]>('/api/access/loan-accounts', 60_000)
        .then((rows) => setLoans(Array.isArray(rows) ? rows : []))
        .catch(() => { loansLoadedRef.current = false; });
    }
  }, [canInitiate, tab, targetType]);

  const loadOutbox = useCallback(async () => {
    if (!canViewOutbox) return;
    setLoadingOutbox(true);
    try {
      const query = outboxStatusFilter ? `?status=${encodeURIComponent(outboxStatusFilter)}&limit=100` : '?limit=100';
      const rows = await apiGet<OutboxMessageRow[]>(`/api/accounting/outbox/messages${query}`);
      setOutboxRows(Array.isArray(rows) ? rows : []);
    } catch (cause) {
      notify.error({ title: 'Outbox unavailable', message: isApiError(cause) ? cause.message : 'Could not load outbox messages.' });
    } finally {
      setLoadingOutbox(false);
    }
  }, [canViewOutbox, outboxStatusFilter]);

  useEffect(() => {
    void loadCollections();
    return () => controllerRef.current?.abort();
  }, [loadCollections]);

  useEffect(() => {
    if (tab === 'outbox') void loadOutbox();
  }, [tab, loadOutbox]);

  const savingsOptions = useMemo(
    () => savings.map((s) => ({ value: s.id, label: `${s.accountNumber} (${s.status})` })),
    [savings],
  );
  const loanOptions = useMemo(
    () => loans.map((l) => ({ value: l.id, label: `${l.accountNumber} (${l.status})` })),
    [loans],
  );

  async function handleInitiate() {
    const amountMinorUnits = Math.round(Number(amountText.trim()) * 100);
    if (!phoneNumber.trim() || !Number.isFinite(amountMinorUnits) || amountMinorUnits <= 0) {
      notify.error({ title: 'Validation error', message: 'Enter a valid Tanzania mobile number and positive amount.' });
      return;
    }
    if (targetType === 'SAVINGS' && !savingsAccountId) {
      notify.error({ title: 'Validation error', message: 'Select the destination savings account.' });
      return;
    }
    if (targetType === 'LOAN' && !loanAccountId) {
      notify.error({ title: 'Validation error', message: 'Select the destination loan account.' });
      return;
    }
    const confirmed = await notify.confirm({
      title: 'Initiate mobile-money collection?',
      message: `Request ${formatTzs(amountMinorUnits)} from ${phoneNumber.trim()} for ${targetType}.`,
    });
    if (!confirmed) return;

    setSubmitting(true);
    try {
      await apiSend('POST', '/api/mobile-money/collections', {
        phoneNumber: phoneNumber.trim(),
        amountMinorUnits,
        targetType,
        savingsAccountId: targetType === 'SAVINGS' ? savingsAccountId : null,
        loanAccountId: targetType === 'LOAN' ? loanAccountId : null,
        description: description.trim() || undefined,
      });
      notify.success({ title: 'Collection initiated', message: 'Mobile-money collection request accepted.' });
      setPhoneNumber('');
      setAmountText('');
      setDescription('');
      await loadCollections();
    } catch (cause) {
      notify.error({ title: 'Collection failed', message: isApiError(cause) ? cause.message : 'Could not initiate mobile-money collection.' });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleInitiateDisbursement() {
    const amountMinorUnits = Math.round(Number(payoutAmountText) * 100);
    if (!payoutPhone.trim() || !Number.isFinite(amountMinorUnits) || amountMinorUnits <= 0 || !payoutLoanId) {
      notify.error({ title: 'Validation error', message: 'Enter a valid phone number, positive amount, and loan account.' });
      return;
    }
    const confirmed = await notify.confirm({
      title: 'Initiate mobile-money disbursement?',
      message: `Send ${formatTzs(amountMinorUnits)} to ${payoutPhone.trim()} for the selected loan.`,
    });
    if (!confirmed) return;

    setSubmitting(true);
    try {
      await apiSend('POST', '/api/mobile-money/disbursements', {
        phoneNumber: payoutPhone.trim(),
        amountMinorUnits,
        loanAccountId: payoutLoanId,
        description: payoutDescription.trim() || undefined,
      });
      notify.success({ title: 'Disbursement initiated', message: 'Mobile-money payout request accepted.' });
      setPayoutPhone('');
      setPayoutAmountText('');
      setPayoutDescription('');
      await loadCollections();
    } catch (cause) {
      notify.error({ title: 'Disbursement failed', message: isApiError(cause) ? cause.message : 'Could not initiate mobile-money disbursement.' });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSimulateCallback(txId: string, status: 'COMPLETED' | 'FAILED') {
    setSimulatingId(txId);
    try {
      await apiSend('POST', `/api/mobile-money/transactions/${encodeURIComponent(txId)}/simulate-callback`, { status });
      notify.success({
        title: `Callback simulated (${status})`,
        message: status === 'COMPLETED' ? 'Transaction completed and SMS notification queued to Outbox.' : 'Transaction marked failed.',
      });
      await loadCollections();
      if (canViewOutbox) void loadOutbox();
    } catch (cause) {
      notify.error({ title: 'Simulation failed', message: isApiError(cause) ? cause.message : 'Could not simulate webhook callback.' });
    } finally {
      setSimulatingId(null);
    }
  }

  async function handleRetryOutbox(messageId: string) {
    setRetryingId(messageId);
    try {
      await apiSend('POST', `/api/accounting/outbox/retry/${encodeURIComponent(messageId)}`, {});
      notify.success({ title: 'Queued for retry', message: 'Outbox message reset to PENDING.' });
      await loadOutbox();
    } catch (cause) {
      notify.error({ title: 'Retry failed', message: isApiError(cause) ? cause.message : 'Could not retry outbox message.' });
    } finally {
      setRetryingId(null);
    }
  }

  if (loading) return <LoadingState />;
  if (forbidden) return <ForbiddenState />;
  if (error) return <ErrorState message={error} onRetry={() => { void loadCollections(); }} />;

  return (
    <div className="page account-form-page">
      <PageHeader
        title="Mobile money"
        actions={(
          <ActionButton
            type="button"
            icon={<RefreshCw size={14} />}
            className="button-secondary"
            onClick={() => { if (tab === 'outbox') void loadOutbox(); else void loadCollections(); }}
          >
            Refresh
          </ActionButton>
        )}
      />

      <PageTabs ariaLabel="Mobile money sections" options={TABS} value={tab} onChange={setTab} idPrefix="momo-outbox" />

      {tab === 'collections' && (
        <div id="momo-outbox-panel" role="tabpanel">
          {canInitiate && (
            <div className="card account-form-card">
              <h3>Initiate collection</h3>
              <div className="account-form-grid">
                <label className="account-form-field">
                  Phone (Tanzania MSISDN)
                  <input value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} disabled={submitting} />
                </label>
                <label className="account-form-field">
                  Amount (TZS)
                  <input type="number" min="1" step="0.01" value={amountText} onChange={(e) => setAmountText(e.target.value)} disabled={submitting} />
                </label>
                <div className="account-form-field">
                  <label htmlFor="momo-target">Target type</label>
                  <PopupSelect
                    ariaLabel="Target type"
                    value={targetType}
                    options={[
                      { value: 'SAVINGS', label: 'Savings deposit' },
                      { value: 'LOAN', label: 'Loan repayment' },
                    ]}
                    onChange={(v) => setTargetType(v === 'LOAN' ? 'LOAN' : 'SAVINGS')}
                    floatingMenu
                  />
                </div>
                {targetType === 'SAVINGS' ? (
                  <div className="account-form-field">
                    <label htmlFor="momo-savings">Savings account</label>
                    <SearchableSelect id="momo-savings" aria-label="Savings account" value={savingsAccountId} options={savingsOptions} onChange={setSavingsAccountId} placeholder="Select savings account" />
                  </div>
                ) : (
                  <div className="account-form-field">
                    <label htmlFor="momo-loan">Loan account</label>
                    <SearchableSelect id="momo-loan" aria-label="Loan account" value={loanAccountId} options={loanOptions} onChange={setLoanAccountId} placeholder="Select loan account" />
                  </div>
                )}
                <label className="account-form-field account-form-field-full">
                  Description
                  <input value={description} onChange={(e) => setDescription(e.target.value)} disabled={submitting} />
                </label>
                <div className="account-form-actions account-form-field-full">
                  <ActionButton type="button" icon={<Send size={14} />} className="button-primary" disabled={submitting} onClick={() => { void handleInitiate(); }}>
                    {submitting ? 'Sending…' : 'Send collection request'}
                  </ActionButton>
                </div>
              </div>
            </div>
          )}

          <div className="card account-form-card-wide">
            <h3>Recent collections</h3>
            {transactions.filter((tx) => tx.targetType !== 'DISBURSEMENT').length === 0 ? (
              <EmptyState title="No mobile-money collections recorded yet." />
            ) : (
              <section className="account-form-table-wrap" aria-label="Mobile-money transactions">
                <table>
                  <thead>
                    <tr>
                      <th>Provider</th>
                      <th>Reference</th>
                      <th>Phone</th>
                      <th>Target</th>
                      <th>Amount</th>
                      <th>Status</th>
                      <th>Created</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.filter((tx) => tx.targetType !== 'DISBURSEMENT').map((tx) => (
                      <tr key={tx.id} {...clickableRowProps(() => setViewingTx(tx))}>
                        <td>{tx.provider}</td>
                        <td>{tx.internalReference}</td>
                        <td>{tx.phoneNumber}</td>
                        <td>{tx.targetType}</td>
                        <td>{formatTzs(tx.amountMinorUnits)}</td>
                        <td>{tx.status}</td>
                        <td>{tx.createdAt.slice(0, 10)}</td>
                        <td>
                          {canInitiate && tx.status === 'PENDING' ? (
                            <div style={{ display: 'flex', gap: 6 }}>
                              <ActionButton
                                type="button"
                                icon={<CheckCircle2 size={14} />}
                                className="button-secondary"
                                disabled={simulatingId === tx.id}
                                onClick={() => { void handleSimulateCallback(tx.id, 'COMPLETED'); }}
                              >
                                Complete
                              </ActionButton>
                              <ActionButton
                                type="button"
                                icon={<XCircle size={14} />}
                                className="button-secondary"
                                disabled={simulatingId === tx.id}
                                onClick={() => { void handleSimulateCallback(tx.id, 'FAILED'); }}
                              >
                                Fail
                              </ActionButton>
                            </div>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}
          </div>
        </div>
      )}

      {tab === 'disbursements' && (
        <div id="momo-outbox-panel" role="tabpanel">
          {canInitiate && (
            <div className="card account-form-card">
              <h3>Initiate disbursement payout</h3>
              <div className="account-form-grid">
                <label className="account-form-field">
                  Recipient phone (TZ MSISDN)
                  <input value={payoutPhone} placeholder="0712345678" onChange={(e) => setPayoutPhone(e.target.value)} disabled={submitting} />
                </label>
                <label className="account-form-field">
                  Amount (TZS)
                  <input type="number" min="1" step="0.01" value={payoutAmountText} onChange={(e) => setPayoutAmountText(e.target.value)} disabled={submitting} />
                </label>
                <div className="account-form-field account-form-field-full">
                  <label htmlFor="momo-payout-loan">Loan account</label>
                  <SearchableSelect id="momo-payout-loan" aria-label="Payout loan account" value={payoutLoanId} options={loanOptions} onChange={setPayoutLoanId} placeholder="Select loan account" />
                </div>
                <label className="account-form-field account-form-field-full">
                  Description
                  <input value={payoutDescription} placeholder="Loan disbursement payout" onChange={(e) => setPayoutDescription(e.target.value)} disabled={submitting} />
                </label>
                <div className="account-form-actions account-form-field-full">
                  <ActionButton type="button" icon={<ArrowUpRight size={14} />} className="button-primary" disabled={submitting} onClick={() => { void handleInitiateDisbursement(); }}>
                    {submitting ? 'Sending…' : 'Send disbursement payout'}
                  </ActionButton>
                </div>
              </div>
            </div>
          )}

          <div className="card account-form-card-wide">
            <h3>Recent disbursements</h3>
            {transactions.filter((tx) => tx.targetType === 'DISBURSEMENT').length === 0 ? (
              <EmptyState title="No mobile-money disbursements recorded yet." />
            ) : (
              <section className="account-form-table-wrap" aria-label="Mobile-money disbursements">
                <table>
                  <thead>
                    <tr>
                      <th>Provider</th>
                      <th>Reference</th>
                      <th>Phone</th>
                      <th>Amount</th>
                      <th>Status</th>
                      <th>Created</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.filter((tx) => tx.targetType === 'DISBURSEMENT').map((tx) => (
                      <tr key={tx.id} {...clickableRowProps(() => setViewingTx(tx))}>
                        <td>{tx.provider}</td>
                        <td>{tx.internalReference}</td>
                        <td>{tx.phoneNumber}</td>
                        <td>{formatTzs(tx.amountMinorUnits)}</td>
                        <td>{tx.status}</td>
                        <td>{tx.createdAt.slice(0, 10)}</td>
                        <td>
                          {canInitiate && tx.status === 'PENDING' ? (
                            <div style={{ display: 'flex', gap: 6 }}>
                              <ActionButton
                                type="button"
                                icon={<CheckCircle2 size={14} />}
                                className="button-secondary"
                                disabled={simulatingId === tx.id}
                                onClick={() => { void handleSimulateCallback(tx.id, 'COMPLETED'); }}
                              >
                                Complete
                              </ActionButton>
                              <ActionButton
                                type="button"
                                icon={<XCircle size={14} />}
                                className="button-secondary"
                                disabled={simulatingId === tx.id}
                                onClick={() => { void handleSimulateCallback(tx.id, 'FAILED'); }}
                              >
                                Fail
                              </ActionButton>
                            </div>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}
          </div>
        </div>
      )}

      {tab === 'outbox' && (
        <div id="momo-outbox-panel" role="tabpanel">
          {!canViewOutbox ? (
            <ForbiddenState message="You do not have access to the transactional outbox queue." />
          ) : (
            <div className="card account-form-card-wide">
              <h3>Transactional outbox queue</h3>
              <div className="account-form-grid" style={{ marginBottom: 12 }}>
                <div className="account-form-field">
                  <label htmlFor="outbox-status-filter">Status filter</label>
                  <PopupSelect
                    ariaLabel="Outbox status filter"
                    value={outboxStatusFilter}
                    options={[
                      { value: '', label: 'All statuses' },
                      { value: 'PENDING', label: 'PENDING' },
                      { value: 'PROCESSED', label: 'PROCESSED' },
                      { value: 'DEAD_LETTER', label: 'DEAD_LETTER' },
                    ]}
                    onChange={setOutboxStatusFilter}
                    floatingMenu
                  />
                </div>
              </div>
              {loadingOutbox ? (
                <LoadingState />
              ) : outboxRows.length === 0 ? (
                <EmptyState title="No outbox messages match this filter." />
              ) : (
                <section className="account-form-table-wrap" aria-label="Outbox messages">
                  <table>
                    <thead>
                      <tr>
                        <th>Channel</th>
                        <th>Event</th>
                        <th>Recipient</th>
                        <th>Attempts</th>
                        <th>Status</th>
                        <th>Last error</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {outboxRows.map((msg) => (
                        <tr key={msg.id} {...clickableRowProps(() => setViewingMsg(msg))}>
                          <td>{msg.channel}</td>
                          <td>{msg.eventType}</td>
                          <td>{msg.recipient}</td>
                          <td>{msg.attemptCount}/{msg.maxAttempts}</td>
                          <td>{msg.status}</td>
                          <td>{msg.lastError ?? '—'}</td>
                          <td>
                            {canRetryOutbox && msg.status !== 'PROCESSED' && (
                              <ActionButton
                                type="button"
                                icon={<RotateCcw size={14} />}
                                className="button-secondary"
                                disabled={retryingId === msg.id}
                                onClick={() => { void handleRetryOutbox(msg.id); }}
                              >
                                {retryingId === msg.id ? 'Retrying…' : 'Retry'}
                              </ActionButton>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              )}
            </div>
          )}
        </div>
      )}
      <RecordDetailModal
        open={viewingTx !== null}
        title={viewingTx ? `Mobile money ${viewingTx.internalReference}` : 'Mobile money details'}
        onClose={() => setViewingTx(null)}
        sections={viewingTx ? [{
          title: 'Transaction details',
          fields: [
            { label: 'Provider', value: viewingTx.provider },
            { label: 'Internal reference', value: viewingTx.internalReference },
            { label: 'Provider reference', value: viewingTx.providerReference || '—' },
            { label: 'Phone number', value: viewingTx.phoneNumber },
            { label: 'Amount', value: `${viewingTx.currency} ${(viewingTx.amountMinorUnits / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` },
            { label: 'Target type', value: viewingTx.targetType },
            { label: 'Status', value: viewingTx.status },
            { label: 'Created at', value: new Date(viewingTx.createdAt).toLocaleString() },
            { label: 'Completed at', value: viewingTx.completedAt ? new Date(viewingTx.completedAt).toLocaleString() : '—' },
            ...(viewingTx.failureReason ? [{ label: 'Failure reason', value: viewingTx.failureReason, wide: true }] : []),
          ],
        }] : []}
      />
      <RecordDetailModal
        open={viewingMsg !== null}
        title="Outbox message details"
        onClose={() => setViewingMsg(null)}
        sections={viewingMsg ? [{
          title: 'Delivery summary',
          fields: [
            { label: 'Channel', value: viewingMsg.channel },
            { label: 'Event type', value: viewingMsg.eventType },
            { label: 'Recipient', value: viewingMsg.recipient },
            { label: 'Status', value: viewingMsg.status },
            { label: 'Attempts', value: `${viewingMsg.attemptCount} / ${viewingMsg.maxAttempts}` },
            { label: 'Created at', value: new Date(viewingMsg.createdAt).toLocaleString() },
            ...(viewingMsg.lastError ? [{ label: 'Last error', value: viewingMsg.lastError, wide: true }] : []),
          ],
        }] : []}
      />
    </div>
  );
}
