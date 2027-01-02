import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ClipboardList, History, RefreshCw, Send } from 'lucide-react';
import { apiGet, apiSend, isApiError } from '../api/client';
import { getPostingOptions, type PostingOptions } from '../api/transactions';
import { useAuth } from '../session/AuthProvider';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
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

type SheetTab = 'collect' | 'history';

type GroupRow = { id: string; name: string; status: string };

type CollectionSheetMemberRow = {
  clientId: string;
  memberName: string;
  loanAccountId: string | null;
  loanAccountNumber: string | null;
  expectedLoanRepaymentMinorUnits: number;
  overdueMinorUnits: number;
  savingsAccountId: string | null;
  savingsAccountNumber: string | null;
  currentSavingsBalanceMinorUnits: number;
};

type CollectionSheetPreview = {
  groupId: string;
  groupName: string;
  branchId: string | null;
  meetingDate: string;
  members: CollectionSheetMemberRow[];
  totalExpectedLoanMinorUnits: number;
};

type CollectionSheetBatchRow = {
  id: string;
  groupId: string;
  meetingDate: string;
  totalLoanCollectedMinorUnits: number;
  totalSavingsCollectedMinorUnits: number;
  attendanceCount: number;
  submittedTransactionCount: number;
  status: string;
  createdAt: string;
};

type EditableMemberEntry = {
  present: boolean;
  loanRepaymentText: string;
  savingsDepositText: string;
};

const TABS = [
  { value: 'collect', label: 'Collect', icon: ClipboardList },
  { value: 'history', label: 'History', icon: History },
] as const;

function formatTzs(minorUnits: number): string {
  return `TZS ${(minorUnits / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function parseMajorToMinor(text: string): number {
  const numeric = Number(text.trim());
  if (!Number.isFinite(numeric) || numeric <= 0) return 0;
  return Math.round(numeric * 100);
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function CollectionSheetPage() {
  const { can } = useAuth();
  const canSubmit = can('transactions.create');

  const [tab, setTab] = useState<SheetTab>('collect');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);

  const [groups, setGroups] = useState<GroupRow[]>([]);
  const [postingOptions, setPostingOptions] = useState<PostingOptions | null>(null);
  const [selectedGroupId, setSelectedGroupId] = useState('');
  const [meetingDate, setMeetingDate] = useState(todayIso);
  const [settlementLedgerId, setSettlementLedgerId] = useState('');
  const [reference, setReference] = useState('');

  const [preview, setPreview] = useState<CollectionSheetPreview | null>(null);
  const [viewingBatch, setViewingBatch] = useState<CollectionSheetBatchRow | null>(null);
  const [entries, setEntries] = useState<Record<string, EditableMemberEntry>>({});
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [history, setHistory] = useState<CollectionSheetBatchRow[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const controllerRef = useRef<AbortController | null>(null);

  const loadBootstrap = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const [groupResult, options] = await Promise.all([
        apiGet<GroupRow[] | { items?: GroupRow[] }>('/api/groups', controller.signal),
        getPostingOptions(controller.signal).catch(() => null),
      ]);
      if (controller.signal.aborted) return;
      setGroups(Array.isArray(groupResult) ? groupResult : (groupResult?.items ?? []));
      setPostingOptions(options);
    } catch (cause) {
      if (controller.signal.aborted) return;
      if (isApiError(cause) && cause.status === 403) setForbidden(true);
      else setError(isApiError(cause) ? cause.message : 'Could not load groups.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  const loadHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const query = selectedGroupId ? `?groupId=${encodeURIComponent(selectedGroupId)}` : '';
      const rows = await apiGet<CollectionSheetBatchRow[]>(`/api/transactions/collection-sheet/history${query}`);
      setHistory(Array.isArray(rows) ? rows : []);
    } catch (cause) {
      notify.error({ title: 'History unavailable', message: isApiError(cause) ? cause.message : 'Could not load collection sheet history.' });
    } finally {
      setLoadingHistory(false);
    }
  }, [selectedGroupId]);

  useEffect(() => {
    void loadBootstrap();
    return () => controllerRef.current?.abort();
  }, [loadBootstrap]);

  useEffect(() => {
    if (tab === 'history') void loadHistory();
  }, [tab, loadHistory]);

  const groupNameById = useMemo(() => new Map(groups.map((g) => [g.id, g.name])), [groups]);

  const settlementLedgerOptions = useMemo(
    () => (postingOptions?.ledgers ?? [])
      .filter((ledger) => ledger.groupType === 'Assets' || ledger.groupType === 'Asset')
      .map((ledger) => ({ value: ledger.id, label: ledger.code ? `${ledger.code} - ${ledger.name}` : ledger.name })),
    [postingOptions],
  );

  async function loadPreview() {
    if (!selectedGroupId || !meetingDate) {
      notify.error({ title: 'Selection required', message: 'Select a group and meeting date first.' });
      return;
    }
    setLoadingPreview(true);
    try {
      const data = await apiGet<CollectionSheetPreview>(
        `/api/transactions/collection-sheet?groupId=${encodeURIComponent(selectedGroupId)}&meetingDate=${encodeURIComponent(meetingDate)}`,
      );
      setPreview(data);
      const initial: Record<string, EditableMemberEntry> = {};
      for (const member of data.members) {
        initial[member.clientId] = {
          present: true,
          loanRepaymentText: member.expectedLoanRepaymentMinorUnits > 0
            ? (member.expectedLoanRepaymentMinorUnits / 100).toFixed(2)
            : '',
          savingsDepositText: '',
        };
      }
      setEntries(initial);
    } catch (cause) {
      notify.error({ title: 'Preview failed', message: isApiError(cause) ? cause.message : 'Could not generate collection sheet preview.' });
    } finally {
      setLoadingPreview(false);
    }
  }

  function updateEntry(clientId: string, patch: Partial<EditableMemberEntry>) {
    setEntries((prev) => ({
      ...prev,
      [clientId]: {
        present: prev[clientId]?.present ?? true,
        loanRepaymentText: prev[clientId]?.loanRepaymentText ?? '',
        savingsDepositText: prev[clientId]?.savingsDepositText ?? '',
        ...patch,
      },
    }));
  }

  const totals = useMemo(() => {
    if (!preview) return { loan: 0, savings: 0, combined: 0, presentCount: 0 };
    let loan = 0;
    let savings = 0;
    let presentCount = 0;
    for (const member of preview.members) {
      const row = entries[member.clientId];
      if (!row) continue;
      if (row.present) presentCount += 1;
      loan += parseMajorToMinor(row.loanRepaymentText);
      savings += parseMajorToMinor(row.savingsDepositText);
    }
    return { loan, savings, combined: loan + savings, presentCount };
  }, [preview, entries]);

  async function submitSheet() {
    if (!preview) return;
    if (!settlementLedgerId) {
      notify.error({ title: 'Ledger required', message: 'Select the settlement cash or bank ledger.' });
      return;
    }
    if (totals.combined <= 0) {
      notify.error({ title: 'Nothing to submit', message: 'Enter at least one loan repayment or savings deposit amount.' });
      return;
    }
    const confirmed = await notify.confirm({
      title: 'Submit collection sheet?',
      message: `Submit ${formatTzs(totals.combined)} (${formatTzs(totals.loan)} loans, ${formatTzs(totals.savings)} savings) for ${preview.groupName}.`,
    });
    if (!confirmed) return;

    setSubmitting(true);
    try {
      await apiSend('POST', '/api/transactions/collection-sheet/submit', {
        groupId: preview.groupId,
        meetingDate: preview.meetingDate,
        settlementLedgerId,
        reference: reference.trim() || undefined,
        entries: preview.members.map((member) => {
          const row = entries[member.clientId];
          return {
            clientId: member.clientId,
            present: row?.present ?? false,
            loanAccountId: member.loanAccountId,
            loanRepaymentMinorUnits: parseMajorToMinor(row?.loanRepaymentText ?? ''),
            savingsAccountId: member.savingsAccountId,
            savingsDepositMinorUnits: parseMajorToMinor(row?.savingsDepositText ?? ''),
          };
        }),
      });
      notify.success({ title: 'Collection sheet submitted', message: `Batch submitted for ${preview.groupName}.` });
      setPreview(null);
      setReference('');
      setEntries({});
      await loadHistory();
    } catch (cause) {
      notify.error({ title: 'Submission failed', message: isApiError(cause) ? cause.message : 'Could not submit collection sheet.' });
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <LoadingState />;
  if (forbidden) return <ForbiddenState />;
  if (error) return <ErrorState message={error} onRetry={() => { void loadBootstrap(); }} />;

  return (
    <div className="page account-form-page">
      <PageHeader title="Collection sheet" />
      <PageTabs ariaLabel="Collection sheet sections" options={TABS} value={tab} onChange={setTab} idPrefix="collection-sheet" />

      {tab === 'collect' && (
        <div id="collection-sheet-panel" role="tabpanel">
          <div className="card account-form-card-wide">
            <h3>Meeting parameters</h3>
            <div className="account-form-grid">
              <div className="account-form-field">
                <label htmlFor="collection-group">Group</label>
                <SearchableSelect
                  id="collection-group"
                  aria-label="Group"
                  value={selectedGroupId}
                  options={groups.map((group) => ({ value: group.id, label: `${group.name} (${group.status})` }))}
                  onChange={setSelectedGroupId}
                  placeholder="Select group"
                />
              </div>
              <label className="account-form-field" htmlFor="collection-date">
                Meeting date
                <DatePicker id="collection-date" value={meetingDate} onChange={setMeetingDate} />
              </label>
              <div className="account-form-field">
                <label htmlFor="collection-ledger">Settlement ledger</label>
                <PopupSelect
                  ariaLabel="Settlement ledger"
                  value={settlementLedgerId}
                  options={[{ value: '', label: 'Select ledger' }, ...settlementLedgerOptions]}
                  onChange={setSettlementLedgerId}
                  floatingMenu
                />
              </div>
              <label className="account-form-field">
                Batch reference
                <input value={reference} onChange={(e) => setReference(e.target.value)} disabled={submitting} />
              </label>
              <div className="account-form-actions account-form-field-full">
                <ActionButton type="button" icon={<RefreshCw size={14} />} className="button-secondary" disabled={loadingPreview} onClick={() => { void loadPreview(); }}>
                  {loadingPreview ? 'Loading…' : 'Load sheet'}
                </ActionButton>
              </div>
            </div>
          </div>

          {preview && (
            <div className="card account-form-card-wide">
              <h3>{preview.groupName} - {preview.meetingDate}</h3>
              {preview.members.length === 0 ? (
                <EmptyState title="No active members in this group." />
              ) : (
                <>
                  <section className="account-form-table-wrap" aria-label="Collection sheet members">
                    <table>
                      <thead>
                        <tr>
                          <th>Present</th>
                          <th>Member</th>
                          <th>Loan due</th>
                          <th>Loan repayment (TZS)</th>
                          <th>Savings account</th>
                          <th>Savings deposit (TZS)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {preview.members.map((member) => {
                          const row = entries[member.clientId] ?? { present: true, loanRepaymentText: '', savingsDepositText: '' };
                          return (
                            <tr key={member.clientId}>
                              <td>
                                <input
                                  type="checkbox"
                                  aria-label={`Mark ${member.memberName} present`}
                                  checked={row.present}
                                  onChange={(e) => updateEntry(member.clientId, { present: e.target.checked })}
                                />
                              </td>
                              <td>{member.memberName}</td>
                              <td>
                                {member.loanAccountNumber
                                  ? `${member.loanAccountNumber}: ${formatTzs(member.expectedLoanRepaymentMinorUnits)}`
                                  : 'No active loan'}
                              </td>
                              <td>
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  aria-label={`Loan repayment for ${member.memberName}`}
                                  disabled={!member.loanAccountId || submitting}
                                  value={row.loanRepaymentText}
                                  onChange={(e) => updateEntry(member.clientId, { loanRepaymentText: e.target.value })}
                                />
                              </td>
                              <td>{member.savingsAccountNumber ?? 'No active savings'}</td>
                              <td>
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  aria-label={`Savings deposit for ${member.memberName}`}
                                  disabled={!member.savingsAccountId || submitting}
                                  value={row.savingsDepositText}
                                  onChange={(e) => updateEntry(member.clientId, { savingsDepositText: e.target.value })}
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </section>
                  <p className="account-form-note" role="status">
                    Present: <strong>{totals.presentCount}</strong> | Loans: <strong>{formatTzs(totals.loan)}</strong> | Savings: <strong>{formatTzs(totals.savings)}</strong> | Total: <strong>{formatTzs(totals.combined)}</strong>
                  </p>
                  {canSubmit && (
                    <div className="account-form-actions">
                      <ActionButton type="button" icon={<Send size={14} />} className="button-primary" disabled={submitting} onClick={() => { void submitSheet(); }}>
                        {submitting ? 'Submitting…' : 'Submit collection sheet'}
                      </ActionButton>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      )}

      {tab === 'history' && (
        <div id="collection-sheet-panel" role="tabpanel">
          <div className="card account-form-card-wide">
            <h3>Submitted batches</h3>
            {loadingHistory ? (
              <LoadingState />
            ) : history.length === 0 ? (
              <EmptyState title="No collection sheet batches submitted yet." />
            ) : (
              <section className="account-form-table-wrap" aria-label="Collection sheet history">
                <table>
                  <thead>
                    <tr>
                      <th>Meeting date</th>
                      <th>Group</th>
                      <th>Attendance</th>
                      <th>Transactions</th>
                      <th>Loans collected</th>
                      <th>Savings collected</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((batch) => (
                      <tr key={batch.id} {...clickableRowProps(() => setViewingBatch(batch))}>
                        <td>{batch.meetingDate}</td>
                        <td>{groupNameById.get(batch.groupId) ?? batch.groupId}</td>
                        <td>{batch.attendanceCount}</td>
                        <td>{batch.submittedTransactionCount}</td>
                        <td>{formatTzs(batch.totalLoanCollectedMinorUnits)}</td>
                        <td>{formatTzs(batch.totalSavingsCollectedMinorUnits)}</td>
                        <td>{batch.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}
          </div>
        </div>
      )}
      <RecordDetailModal
        open={viewingBatch !== null}
        title="Collection sheet batch details"
        onClose={() => setViewingBatch(null)}
        sections={viewingBatch ? [{
          title: 'Batch summary',
          fields: [
            { label: 'Batch ID', value: viewingBatch.id },
            { label: 'Group', value: groupNameById.get(viewingBatch.groupId) ?? viewingBatch.groupId },
            { label: 'Meeting date', value: viewingBatch.meetingDate },
            { label: 'Status', value: viewingBatch.status },
            { label: 'Attendance count', value: String(viewingBatch.attendanceCount) },
            { label: 'Submitted transactions', value: String(viewingBatch.submittedTransactionCount) },
            { label: 'Loans collected', value: formatTzs(viewingBatch.totalLoanCollectedMinorUnits) },
            { label: 'Savings collected', value: formatTzs(viewingBatch.totalSavingsCollectedMinorUnits) },
          ],
        }] : []}
      />
    </div>
  );
}
