import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, Plus, RefreshCw, Repeat, Save, Trash2, X } from 'lucide-react';
import { apiGet, apiGetCached, apiSend, isApiError } from '../api/client';
import { useAuth } from '../session/AuthProvider';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import { DialogShell } from '../ui/DialogShell';
import { PageHeader } from '../ui/PageHeader';
import { PopupSelect } from '../ui/PopupSelect';
import { RecordDetailModal } from '../ui/RecordDetailModal';
import { clickableRowProps } from '../ui/rowClick';
import { SearchableSelect } from '../ui/SearchableSelect';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { formatMoney } from '../ui/format';
import { notify } from '../ui/notify';
import '../settings/branches.css';
import './account-forms.css';

type AutoDebitRuleRow = {
  id: string;
  loanAccountId: string;
  accountNumber: string;
  memberName: string;
  sourceSavingsAccountId: string;
  sourceAccount: string;
  sourceProduct: string;
  rule: string;
  amountMinorUnits: number;
  frequency: string;
  interval: number;
  nextExecutionDate: string;
  consentReference: string;
  status: string;
  executionCount: number;
  lastExecutedAt: string | null;
};

type LedgerOption = { id: string; code: string; name: string };
type LoanOption = { id: string; accountNumber: string; memberName: string; clientId: string; status: string };
type SavingsOption = { id: string; accountNumber: string; clientId: string; status: string };

type RulesResponse = {
  rules: AutoDebitRuleRow[];
  principalLedgers: LedgerOption[];
};

const STATUS_FILTERS = [
  { value: 'ALL', label: 'All statuses' },
  { value: 'Active', label: 'Active' },
  { value: 'Paused', label: 'Paused' },
];

const FREQUENCY_OPTIONS = [
  { value: 'Daily', label: 'Daily' },
  { value: 'Weekly', label: 'Weekly' },
  { value: 'Monthly', label: 'Monthly' },
];

function money(minorUnits: number) {
  return formatMoney(String(minorUnits ?? 0), { currency: 'TZS', scale: 2 });
}

function nextMonthIso() {
  const d = new Date();
  d.setMonth(d.getMonth() + 1);
  return d.toISOString().slice(0, 10);
}

export default function AutoDebitPage() {
  const { can } = useAuth();
  const canEdit = can('loans.edit');

  const [rules, setRules] = useState<AutoDebitRuleRow[]>([]);
  const [principalLedgers, setPrincipalLedgers] = useState<LedgerOption[]>([]);
  const [loans, setLoans] = useState<LoanOption[]>([]);
  const [savings, setSavings] = useState<SavingsOption[]>([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [loanAccountId, setLoanAccountId] = useState('');
  const [sourceSavingsAccountId, setSourceSavingsAccountId] = useState('');
  const [principalLedgerId, setPrincipalLedgerId] = useState('');
  const [amountText, setAmountText] = useState('');
  const [frequency, setFrequency] = useState('Monthly');
  const [interval, setInterval] = useState('1');
  const [nextExecutionDate, setNextExecutionDate] = useState(nextMonthIso());
  const [consentReference, setConsentReference] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<AutoDebitRuleRow | null>(null);
  const [viewing, setViewing] = useState<AutoDebitRuleRow | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const optionsLoadedRef = useRef(false);

  const loadModalOptions = useCallback(async () => {
    if (optionsLoadedRef.current) return;
    optionsLoadedRef.current = true;
    const [loanRows, savingsRows] = await Promise.all([
      apiGetCached<LoanOption[]>('/api/access/loan-accounts', 60_000).catch(() => null),
      apiGetCached<SavingsOption[]>('/api/access/savings-accounts', 60_000).catch(() => null),
    ]);
    if (Array.isArray(loanRows)) setLoans(loanRows);
    else optionsLoadedRef.current = false;
    if (Array.isArray(savingsRows)) setSavings(savingsRows);
    else optionsLoadedRef.current = false;
  }, []);

  const load = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setForbidden(false);
    setError(null);
    try {
      const data = await apiGet<RulesResponse>('/api/auto-debit/rules', controller.signal);
      if (controller.signal.aborted) return;
      setRules(data.rules);
      setPrincipalLedgers(data.principalLedgers);
    } catch (err) {
      if (controller.signal.aborted) return;
      if (isApiError(err) && err.status === 403) setForbidden(true);
      else setError(err instanceof Error ? err.message : 'Unable to load auto-debit rules.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    return () => abortRef.current?.abort();
  }, [load]);

  useEffect(() => {
    if (modalOpen) void loadModalOptions();
  }, [modalOpen, loadModalOptions]);

  const filteredRules = useMemo(
    () => (statusFilter === 'ALL' ? rules : rules.filter((r) => r.status === statusFilter)),
    [rules, statusFilter],
  );

  const eligibleLoans = useMemo(
    () =>
      loans
        .filter((l) => ['ACTIVE', 'DELINQUENT', 'DISBURSED'].includes((l.status ?? '').toUpperCase()))
        .map((l) => ({ value: l.id, label: `${l.accountNumber} — ${l.memberName} (${l.status})` })),
    [loans],
  );

  const selectedLoan = useMemo(() => loans.find((l) => l.id === loanAccountId), [loans, loanAccountId]);

  const eligibleSavings = useMemo(
    () =>
      savings
        .filter((s) => (!selectedLoan || s.clientId === selectedLoan.clientId) && (s.status ?? '').toLowerCase() === 'active')
        .map((s) => ({ value: s.id, label: `${s.accountNumber} (${s.status})` })),
    [savings, selectedLoan],
  );

  const ledgerOptions = useMemo(
    () => principalLedgers.map((l) => ({ value: l.id, label: `${l.code} — ${l.name}` })),
    [principalLedgers],
  );

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    const major = Number.parseFloat(amountText);
    const parsedInterval = Number.parseInt(interval, 10);
    if (!loanAccountId || !sourceSavingsAccountId || !principalLedgerId) {
      notify.error({ title: 'Required fields', message: 'Select a loan, source savings account, and principal ledger.' });
      return;
    }
    if (!Number.isFinite(major) || major <= 0 || !Number.isFinite(parsedInterval) || parsedInterval < 1 || !consentReference.trim()) {
      notify.error({ title: 'Invalid rule', message: 'Provide a positive amount, interval >= 1, and borrower consent reference.' });
      return;
    }
    setBusy(true);
    try {
      await apiSend('POST', `/api/access/loan-accounts/${loanAccountId}/standing-instructions`, {
        amountMinorUnits: Math.round(major * 100),
        frequency,
        interval: parsedInterval,
        nextExecutionDate,
        sourceSavingsAccountId,
        principalLedgerId,
        consentReference: consentReference.trim(),
      });
      notify.success({ title: 'Auto-debit rule created', message: 'Standing instruction saved.' });
      setModalOpen(false);
      setAmountText('');
      setConsentReference('');
      await load();
    } catch (err) {
      notify.error({ title: 'Save failed', message: err instanceof Error ? err.message : 'Unable to create rule.' });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleStatus = async (row: AutoDebitRuleRow) => {
    const nextStatus = row.status === 'Active' ? 'Paused' : 'Active';
    setBusy(true);
    try {
      await apiSend('PUT', `/api/auto-debit/rules/${row.id}/status`, { status: nextStatus });
      notify.success({ title: 'Status updated', message: `${row.accountNumber} rule is now ${nextStatus.toLowerCase()}.` });
      await load();
    } catch (err) {
      notify.error({ title: 'Update failed', message: err instanceof Error ? err.message : 'Unable to update status.' });
    } finally {
      setBusy(false);
    }
  };

  const handleExecute = async (row: AutoDebitRuleRow) => {
    setBusy(true);
    try {
      const res = await apiSend<{ submitted: number }>('POST', `/api/access/loan-accounts/${row.loanAccountId}/standing-instructions/execute`);
      notify.success({ title: 'Execution triggered', message: `Submitted ${res.submitted} repayment instruction(s).` });
      await load();
    } catch (err) {
      notify.error({ title: 'Execution failed', message: err instanceof Error ? err.message : 'Unable to run standing instruction.' });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await apiSend('DELETE', `/api/access/loan-accounts/${deleteTarget.loanAccountId}/standing-instructions/${deleteTarget.id}`);
      notify.success({ title: 'Rule deleted', message: 'Standing instruction removed.' });
      setDeleteTarget(null);
      await load();
    } catch (err) {
      notify.error({ title: 'Delete failed', message: err instanceof Error ? err.message : 'Unable to delete rule.' });
    } finally {
      setBusy(false);
    }
  };

  if (forbidden) return <ForbiddenState />;
  if (loading && rules.length === 0) return <LoadingState label="Loading auto-debit rules…" />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;

  const activeCount = rules.filter((r) => r.status === 'Active').length;
  const pausedCount = rules.filter((r) => r.status === 'Paused').length;
  const totalExecutions = rules.reduce((sum, r) => sum + r.executionCount, 0);

  return (
    <div className="page account-form-page">
      <PageHeader
        title="Auto Debit"
        icon={<Repeat size={20} />}
        description="Manage recurring standing instructions linking borrower savings accounts to scheduled loan repayments."
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12, marginBottom: 16 }}>
        <div className="card" style={{ padding: '12px 14px' }}>
          <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Total rules</div>
          <div style={{ fontSize: 22, fontWeight: 600, marginTop: 4 }}>{rules.length}</div>
        </div>
        <div className="card" style={{ padding: '12px 14px' }}>
          <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Active</div>
          <div style={{ fontSize: 22, fontWeight: 600, marginTop: 4 }}>{activeCount}</div>
        </div>
        <div className="card" style={{ padding: '12px 14px' }}>
          <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Paused</div>
          <div style={{ fontSize: 22, fontWeight: 600, marginTop: 4 }}>{pausedCount}</div>
        </div>
        <div className="card" style={{ padding: '12px 14px' }}>
          <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Total executions</div>
          <div style={{ fontSize: 22, fontWeight: 600, marginTop: 4 }}>{totalExecutions}</div>
        </div>
      </div>

      <div className="card" style={{ padding: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 14 }}>
          <div className="account-form-field" style={{ minWidth: 180 }}>
            <PopupSelect label="Status" ariaLabel="Status filter" value={statusFilter} options={STATUS_FILTERS} onChange={setStatusFilter} />
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <ActionButton type="button" icon={<RefreshCw />} className="button-secondary" onClick={() => void load()}>
              Refresh
            </ActionButton>
            {canEdit && (
              <ActionButton type="button" icon={<Plus />} className="button-primary" onClick={() => setModalOpen(true)}>
                Add rule
              </ActionButton>
            )}
          </div>
        </div>

        {filteredRules.length === 0 ? (
          <EmptyState
            title="No auto-debit rules"
            description="Create a standing instruction to automatically submit scheduled repayments from a borrower's savings account."
          />
        ) : (
          <div className="account-form-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Loan</th>
                  <th>Member</th>
                  <th>Source savings</th>
                  <th>Amount</th>
                  <th>Schedule</th>
                  <th>Next run</th>
                  <th>Executions</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredRules.map((row) => (
                  <tr key={row.id} {...clickableRowProps(() => setViewing(row))}>
                    <td>{row.accountNumber}</td>
                    <td>{row.memberName}</td>
                    <td>{row.sourceAccount}</td>
                    <td>{money(row.amountMinorUnits)}</td>
                    <td>Every {row.interval} {row.frequency}</td>
                    <td>{row.nextExecutionDate}</td>
                    <td>{row.executionCount}</td>
                    <td>{row.status}</td>
                    <td>
                      {canEdit ? (
                        <div style={{ display: 'flex', gap: 6 }}>
                          <ActionButton
                            type="button"
                            icon={row.status === 'Active' ? <Pause /> : <Play />}
                            className="button-secondary"
                            disabled={busy}
                            onClick={() => void handleToggleStatus(row)}
                          >
                            {row.status === 'Active' ? 'Pause' : 'Resume'}
                          </ActionButton>
                          <ActionButton type="button" icon={<Play />} className="button-secondary" disabled={busy || row.status !== 'Active'} onClick={() => void handleExecute(row)}>
                            Run
                          </ActionButton>
                          <ActionButton type="button" icon={<Trash2 />} className="button-secondary" disabled={busy} onClick={() => setDeleteTarget(row)}>
                            Delete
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
          </div>
        )}
      </div>

      <RecordDetailModal
        open={viewing !== null}
        title="Auto-debit rule details"
        onClose={() => setViewing(null)}
        sections={viewing ? [{
          title: 'Standing instruction details',
          fields: [
            { label: 'Loan account', value: viewing.accountNumber },
            { label: 'Member', value: viewing.memberName },
            { label: 'Source savings', value: `${viewing.sourceAccount} (${viewing.sourceProduct})` },
            { label: 'Amount', value: money(viewing.amountMinorUnits) },
            { label: 'Schedule', value: `Every ${viewing.interval} ${viewing.frequency}` },
            { label: 'Next run date', value: viewing.nextExecutionDate },
            { label: 'Status', value: viewing.status },
            { label: 'Executions', value: String(viewing.executionCount) },
            { label: 'Last executed', value: viewing.lastExecutedAt ? new Date(viewing.lastExecutedAt).toLocaleString() : 'Never' },
            { label: 'Consent reference', value: viewing.consentReference || '—', wide: true },
          ],
        }] : []}
      />

      <DialogShell
        title="Add auto-debit rule"
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <ActionButton type="button" icon={<X />} className="button-secondary" onClick={() => setModalOpen(false)}>Cancel</ActionButton>
            <ActionButton type="submit" form="auto-debit-rule-form" icon={<Save />} className="button-primary" disabled={busy}>
              Save rule
            </ActionButton>
          </>
        }
      >
        <form id="auto-debit-rule-form" className="account-form-grid" onSubmit={(e) => void handleCreate(e)}>
          <div className="account-form-field account-form-field-full">
            <label htmlFor="auto-debit-loan">Loan account</label>
            <SearchableSelect
              id="auto-debit-loan"
              aria-label="Loan account"
              value={loanAccountId}
              placeholder="Select loan account…"
              options={eligibleLoans}
              onChange={(value) => {
                setLoanAccountId(value);
                setSourceSavingsAccountId('');
              }}
            />
          </div>
          <div className="account-form-field account-form-field-full">
            <label htmlFor="auto-debit-savings">Source savings account</label>
            <SearchableSelect
              id="auto-debit-savings"
              aria-label="Source savings account"
              value={sourceSavingsAccountId}
              placeholder="Select borrower savings account…"
              options={eligibleSavings}
              onChange={setSourceSavingsAccountId}
            />
          </div>
          <div className="account-form-field account-form-field-full">
            <label htmlFor="auto-debit-ledger">Principal ledger</label>
            <SearchableSelect
              id="auto-debit-ledger"
              aria-label="Principal ledger"
              value={principalLedgerId}
              placeholder="Select approved principal ledger…"
              options={ledgerOptions}
              onChange={setPrincipalLedgerId}
            />
          </div>
          <label className="account-form-field">
            Amount (TZS)
            <input type="number" min="0" step="0.01" placeholder="25000" value={amountText} onChange={(e) => setAmountText(e.target.value)} required />
          </label>
          <div className="account-form-field">
            <PopupSelect label="Frequency" ariaLabel="Frequency" value={frequency} options={FREQUENCY_OPTIONS} onChange={setFrequency} floatingMenu />
          </div>
          <label className="account-form-field">
            Interval
            <input type="number" min="1" max="365" value={interval} onChange={(e) => setInterval(e.target.value)} required />
          </label>
          <div className="account-form-field">
            <span>Next execution date</span>
            <DatePicker ariaLabel="Next execution date" value={nextExecutionDate} onChange={setNextExecutionDate} />
          </div>
          <label className="account-form-field account-form-field-full">
            Consent reference
            <input placeholder="MANDATE-2026-001" value={consentReference} onChange={(e) => setConsentReference(e.target.value)} required />
          </label>
        </form>
      </DialogShell>

      <DialogShell
        title="Delete auto-debit rule"
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        footer={
          <>
            <ActionButton type="button" icon={<X />} className="button-secondary" onClick={() => setDeleteTarget(null)}>Cancel</ActionButton>
            <ActionButton type="button" icon={<Trash2 />} className="button-primary" disabled={busy} onClick={() => void handleDelete()}>
              Delete
            </ActionButton>
          </>
        }
      >
        <p style={{ margin: 0 }}>
          Remove standing instruction for loan <strong>{deleteTarget?.accountNumber}</strong>?
        </p>
      </DialogShell>
    </div>
  );
}
