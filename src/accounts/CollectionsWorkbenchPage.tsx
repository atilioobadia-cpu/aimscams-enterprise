import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BellRing,
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  MessageSquarePlus,
  Pencil,
  PhoneCall,
  Play,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { apiGet, apiSend, isApiError } from '../api/client';
import { useAuth } from '../session/AuthProvider';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import { DialogShell } from '../ui/DialogShell';
import { PageHeader } from '../ui/PageHeader';
import { PageTabs } from '../ui/PageTabs';
import { PopupSelect } from '../ui/PopupSelect';
import { RecordDetailModal } from '../ui/RecordDetailModal';
import { clickableRowProps } from '../ui/rowClick';
import { SearchableSelect } from '../ui/SearchableSelect';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { formatMoney } from '../ui/format';
import { notify } from '../ui/notify';
import '../settings/branches.css';
import './account-forms.css';

type WorkbenchTab = 'cases' | 'promises' | 'dunning';

type CollectionLoanOption = {
  loanId: string;
  accountNumber: string;
  memberName: string;
  status: string;
  daysPastDue: number;
  overdueAmountMinorUnits: number;
  hasOpenCase: boolean;
};

type CollectionsAgingCount = {
  bucket: string;
  caseCount: number;
  overdueAmountMinorUnits: number;
};

type CollectionsSummary = {
  openCases: number;
  escalatedOrCriticalCases: number;
  pendingPromises: number;
  brokenPromises: number;
  totalOverdueMinorUnits: number;
  agingBuckets: CollectionsAgingCount[];
  eligibleLoans: CollectionLoanOption[];
};

type CollectionCaseRow = {
  id: string;
  caseNumber: string;
  loanAccountId: string;
  accountNumber: string;
  clientId: string;
  memberName: string;
  memberPhone: string | null;
  memberEmail: string | null;
  status: string;
  priority: string;
  agingBucket: string;
  daysPastDue: number;
  overdueAmountMinorUnits: number;
  assignedOfficerId: string | null;
  assignedOfficerName: string | null;
  nextFollowUpDate: string | null;
  summary: string | null;
  pendingPromises: number;
  lastActivityAt: string | null;
  openedAt: string;
  resolvedAt: string | null;
};

type PromiseRecord = {
  id: string;
  collectionCaseId: string;
  loanAccountId: string;
  promisedAmountMinorUnits: number;
  promisedDate: string;
  status: string;
  actualPaidMinorUnits: number;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
};

type ActivityLog = {
  id: string;
  collectionCaseId: string;
  channel: string;
  outcome: string;
  notes: string;
  nextActionDate: string | null;
  outboxMessageId: string | null;
  actorName: string | null;
  loggedAt: string;
};

type CollectionCaseDetail = {
  case: CollectionCaseRow;
  loanStatus: string;
  loanProductName: string;
  loanBalanceMinorUnits: number;
  promises: PromiseRecord[];
  activities: ActivityLog[];
};

type PromiseListItem = {
  id: string;
  collectionCaseId: string;
  caseNumber: string;
  loanAccountId: string;
  accountNumber: string;
  memberName: string;
  promisedAmountMinorUnits: number;
  promisedDate: string;
  status: string;
  actualPaidMinorUnits: number;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
};

type DunningRule = {
  id: string;
  name: string;
  minDaysPastDue: number;
  maxDaysPastDue: number | null;
  channel: string;
  frequencyDays: number;
  messageTemplate: string;
  isActive: boolean;
  autoEscalate: boolean;
  createdAt: string;
  updatedAt: string;
};

type SyncResult = {
  casesOpened: number;
  casesRefreshed: number;
  promisesMarkedBroken: number;
  asOfDate: string;
};

type RunDunningResult = {
  rulesEvaluated: number;
  casesMatched: number;
  messagesEnqueued: number;
  skippedAlreadySent: number;
  casesEscalated: number;
  asOfDate: string;
};

const TABS = [
  { value: 'cases', label: 'Cases', icon: Briefcase },
  { value: 'promises', label: 'Promises to pay', icon: ClipboardCheck },
  { value: 'dunning', label: 'Dunning rules', icon: BellRing },
] as const;

const CASE_STATUS_FILTERS = [
  { value: 'ACTIVE', label: 'Active cases' },
  { value: 'ALL', label: 'All statuses' },
  { value: 'OPEN', label: 'Open' },
  { value: 'IN_PROGRESS', label: 'In progress' },
  { value: 'PROMISE_TO_PAY', label: 'Promise to pay' },
  { value: 'ESCALATED', label: 'Escalated' },
  { value: 'RESOLVED', label: 'Resolved' },
  { value: 'CLOSED', label: 'Closed' },
];

const CASE_STATUS_OPTIONS = [
  { value: 'OPEN', label: 'Open' },
  { value: 'IN_PROGRESS', label: 'In progress' },
  { value: 'PROMISE_TO_PAY', label: 'Promise to pay' },
  { value: 'ESCALATED', label: 'Escalated' },
  { value: 'RESOLVED', label: 'Resolved' },
  { value: 'CLOSED', label: 'Closed' },
];

const PRIORITY_FILTERS = [
  { value: 'ALL', label: 'All priorities' },
  { value: 'CRITICAL', label: 'Critical' },
  { value: 'HIGH', label: 'High' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'LOW', label: 'Low' },
];

const PRIORITY_OPTIONS = [
  { value: 'LOW', label: 'Low' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'HIGH', label: 'High' },
  { value: 'CRITICAL', label: 'Critical' },
];

const PROMISE_FILTERS = [
  { value: 'ALL', label: 'All statuses' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'KEPT', label: 'Kept' },
  { value: 'PARTIAL', label: 'Partial' },
  { value: 'BROKEN', label: 'Broken' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

const ACTIVITY_CHANNEL_OPTIONS = [
  { value: 'CALL', label: 'Phone call' },
  { value: 'SMS', label: 'SMS' },
  { value: 'EMAIL', label: 'Email' },
  { value: 'FIELD_VISIT', label: 'Field visit' },
  { value: 'LETTER', label: 'Demand letter' },
  { value: 'NOTE', label: 'Internal note' },
];

const ACTIVITY_OUTCOME_OPTIONS = [
  { value: 'REACHED', label: 'Reached borrower' },
  { value: 'NO_ANSWER', label: 'No answer' },
  { value: 'PROMISE_MADE', label: 'Promise made' },
  { value: 'DISPUTE', label: 'Dispute raised' },
  { value: 'REMINDER_SENT', label: 'Reminder sent' },
  { value: 'ESCALATED', label: 'Escalated' },
  { value: 'NOTE', label: 'Note logged' },
];

const DUNNING_CHANNEL_OPTIONS = [
  { value: 'SMS', label: 'SMS' },
  { value: 'EMAIL', label: 'Email' },
  { value: 'BOTH', label: 'SMS & Email' },
];

function money(minorUnits: number) {
  return formatMoney(String(minorUnits ?? 0), { currency: 'TZS', scale: 2 });
}

function statusBadgeStyle(status: string) {
  const s = status.toUpperCase();
  if (s === 'ESCALATED' || s === 'CRITICAL' || s === 'BROKEN') {
    return { background: '#fef2f2', color: '#b42318', borderColor: '#fecdca' };
  }
  if (s === 'PROMISE_TO_PAY' || s === 'HIGH' || s === 'PENDING' || s === 'PARTIAL') {
    return { background: '#fff7ed', color: '#b54708', borderColor: '#fedf89' };
  }
  if (s === 'RESOLVED' || s === 'CLOSED' || s === 'KEPT') {
    return { background: '#ecfdf3', color: '#027a48', borderColor: '#abefc6' };
  }
  return { background: '#f0f6fc', color: '#075985', borderColor: '#bae6fd' };
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

function tomorrowIso() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  return date.toISOString().slice(0, 10);
}

function formatDateTime(value: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

function formatStatusLabel(value: string) {
  return value.replaceAll('_', ' ');
}

export default function CollectionsWorkbenchPage() {
  const { can } = useAuth();
  const canEdit = can('loans.edit');

  const [tab, setTab] = useState<WorkbenchTab>('cases');
  const [summary, setSummary] = useState<CollectionsSummary | null>(null);
  const [cases, setCases] = useState<CollectionCaseRow[]>([]);
  const [promises, setPromises] = useState<PromiseListItem[]>([]);
  const [rules, setRules] = useState<DunningRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [caseStatusFilter, setCaseStatusFilter] = useState('ACTIVE');
  const [casePriorityFilter, setCasePriorityFilter] = useState('ALL');
  const [caseSearch, setCaseSearch] = useState('');
  const [promiseFilter, setPromiseFilter] = useState('ALL');

  const [openCaseModal, setOpenCaseModal] = useState(false);
  const [newLoanId, setNewLoanId] = useState('');
  const [newPriority, setNewPriority] = useState('MEDIUM');
  const [newFollowUpDate, setNewFollowUpDate] = useState(tomorrowIso());
  const [newSummary, setNewSummary] = useState('');

  const [selectedDetail, setSelectedDetail] = useState<CollectionCaseDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [editStatus, setEditStatus] = useState('OPEN');
  const [editPriority, setEditPriority] = useState('MEDIUM');
  const [editNextFollowUp, setEditNextFollowUp] = useState('');
  const [editSummary, setEditSummary] = useState('');

  const [activityChannel, setActivityChannel] = useState('CALL');
  const [activityOutcome, setActivityOutcome] = useState('REACHED');
  const [activityNextDate, setActivityNextDate] = useState('');
  const [activityNotes, setActivityNotes] = useState('');

  const [ptpAmount, setPtpAmount] = useState('');
  const [ptpDate, setPtpDate] = useState(tomorrowIso());
  const [ptpNotes, setPtpNotes] = useState('');

  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [ruleName, setRuleName] = useState('');
  const [ruleMinDpd, setRuleMinDpd] = useState('1');
  const [ruleMaxDpd, setRuleMaxDpd] = useState('30');
  const [ruleChannel, setRuleChannel] = useState('SMS');
  const [ruleFrequency, setRuleFrequency] = useState('3');
  const [ruleTemplate, setRuleTemplate] = useState(
    'Dear {memberName}, your loan {accountNumber} is {daysPastDue} days overdue ({overdueAmount}). Please arrange repayment.',
  );
  const [ruleActive, setRuleActive] = useState(true);
  const [ruleAutoEscalate, setRuleAutoEscalate] = useState(false);
  const [deleteRuleTarget, setDeleteRuleTarget] = useState<DunningRule | null>(null);
  const [viewingPromise, setViewingPromise] = useState<PromiseListItem | null>(null);
  const [viewingRule, setViewingRule] = useState<DunningRule | null>(null);

  const loadAbortRef = useRef<AbortController | null>(null);
  const promisesLoadedRef = useRef(false);
  const rulesLoadedRef = useRef(false);

  const loadSummary = useCallback(async () => {
    try {
      const summaryRes = await apiGet<CollectionsSummary>('/api/collections/summary');
      setSummary(summaryRes);
    } catch (err) {
      if (isApiError(err) && err.status === 403) setForbidden(true);
      else setError(err instanceof Error ? err.message : 'Unable to load collections summary.');
    }
  }, []);

  const loadCases = useCallback(async () => {
    loadAbortRef.current?.abort();
    const controller = new AbortController();
    loadAbortRef.current = controller;
    setLoading(true);
    setForbidden(false);
    setError(null);
    try {
      const caseParams = new URLSearchParams();
      if (caseStatusFilter) caseParams.set('status', caseStatusFilter);
      if (casePriorityFilter) caseParams.set('priority', casePriorityFilter);
      const casesRes = await apiGet<CollectionCaseRow[]>(`/api/collections/cases?${caseParams.toString()}`, controller.signal);
      if (controller.signal.aborted) return;
      setCases(casesRes);
    } catch (err) {
      if (controller.signal.aborted) return;
      if (isApiError(err) && err.status === 403) setForbidden(true);
      else setError(err instanceof Error ? err.message : 'Unable to load collection cases.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [casePriorityFilter, caseStatusFilter]);

  const loadPromises = useCallback(async () => {
    try {
      const promiseParams = new URLSearchParams();
      if (promiseFilter) promiseParams.set('status', promiseFilter);
      const promisesRes = await apiGet<PromiseListItem[]>(`/api/collections/promises?${promiseParams.toString()}`);
      setPromises(promisesRes);
      promisesLoadedRef.current = true;
    } catch (err) {
      if (isApiError(err) && err.status === 403) setForbidden(true);
      else setError(err instanceof Error ? err.message : 'Unable to load promises to pay.');
    }
  }, [promiseFilter]);

  const loadRules = useCallback(async () => {
    try {
      const rulesRes = await apiGet<DunningRule[]>('/api/collections/dunning-rules');
      setRules(rulesRes);
      rulesLoadedRef.current = true;
    } catch (err) {
      if (isApiError(err) && err.status === 403) setForbidden(true);
      else setError(err instanceof Error ? err.message : 'Unable to load dunning rules.');
    }
  }, []);

  const loadAll = useCallback(async () => {
    await Promise.all([
      loadSummary(),
      loadCases(),
      tab === 'promises' || promisesLoadedRef.current ? loadPromises() : Promise.resolve(),
      tab === 'dunning' || rulesLoadedRef.current ? loadRules() : Promise.resolve(),
    ]);
  }, [tab, loadSummary, loadCases, loadPromises, loadRules]);

  useEffect(() => {
    void loadSummary();
    return () => loadAbortRef.current?.abort();
  }, [loadSummary]);

  useEffect(() => {
    void loadCases();
  }, [loadCases]);

  useEffect(() => {
    if (tab === 'promises') void loadPromises();
  }, [tab, loadPromises]);

  useEffect(() => {
    if (tab === 'dunning') void loadRules();
  }, [tab, loadRules]);

  const filteredCases = useMemo(() => {
    const query = caseSearch.trim().toLowerCase();
    if (!query) return cases;
    return cases.filter(
      (row) =>
        row.caseNumber.toLowerCase().includes(query) ||
        row.accountNumber.toLowerCase().includes(query) ||
        row.memberName.toLowerCase().includes(query) ||
        (row.assignedOfficerName ?? '').toLowerCase().includes(query),
    );
  }, [caseSearch, cases]);

  const openableLoanOptions = useMemo(
    () =>
      (summary?.eligibleLoans ?? [])
        .filter((loan) => !loan.hasOpenCase)
        .map((loan) => ({
          value: loan.loanId,
          label: `${loan.accountNumber} — ${loan.memberName} (${loan.daysPastDue} DPD)`,
        })),
    [summary],
  );

  const openCaseDetail = useCallback(async (caseId: string) => {
    setDetailLoading(true);
    try {
      const detail = await apiGet<CollectionCaseDetail>(`/api/collections/cases/${caseId}`);
      setSelectedDetail(detail);
      setEditStatus(detail.case.status);
      setEditPriority(detail.case.priority);
      setEditNextFollowUp(detail.case.nextFollowUpDate ?? '');
      setEditSummary(detail.case.summary ?? '');
      setActivityNotes('');
      setActivityNextDate('');
      setPtpAmount('');
      setPtpNotes('');
      setPtpDate(tomorrowIso());
    } catch (err) {
      notify.error({ title: 'Error', message: err instanceof Error ? err.message : 'Failed to load case detail.' });
    } finally {
      setDetailLoading(false);
    }
  }, []);

  const handleSyncDelinquent = async () => {
    setBusy(true);
    try {
      const result = await apiSend<SyncResult>('POST', '/api/collections/cases/sync', { minDaysPastDue: 1 });
      notify.success({
        title: 'Delinquency sync complete',
        message: `Opened ${result.casesOpened}, refreshed ${result.casesRefreshed}, marked ${result.promisesMarkedBroken} promise(s) broken.`,
      });
      await loadAll();
    } catch (err) {
      notify.error({ title: 'Sync failed', message: err instanceof Error ? err.message : 'Unable to sync delinquent loans.' });
    } finally {
      setBusy(false);
    }
  };

  const handleCreateCase = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!newLoanId) {
      notify.error({ title: 'Required field', message: 'Select a loan account first.' });
      return;
    }
    setBusy(true);
    try {
      const created = await apiSend<CollectionCaseDetail>('POST', '/api/collections/cases', {
        loanAccountId: newLoanId,
        priority: newPriority,
        nextFollowUpDate: newFollowUpDate || null,
        summary: newSummary.trim() || null,
      });
      notify.success({ title: 'Case opened', message: `Opened ${created.case.caseNumber} for ${created.case.accountNumber}.` });
      setOpenCaseModal(false);
      setNewLoanId('');
      setNewSummary('');
      await loadAll();
      setSelectedDetail(created);
      setEditStatus(created.case.status);
      setEditPriority(created.case.priority);
      setEditNextFollowUp(created.case.nextFollowUpDate ?? '');
      setEditSummary(created.case.summary ?? '');
    } catch (err) {
      notify.error({ title: 'Unable to open case', message: err instanceof Error ? err.message : 'Request failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateCase = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedDetail) return;
    setBusy(true);
    try {
      const updated = await apiSend<CollectionCaseDetail>('PUT', `/api/collections/cases/${selectedDetail.case.id}`, {
        status: editStatus,
        priority: editPriority,
        nextFollowUpDate: editNextFollowUp || null,
        summary: editSummary.trim(),
      });
      setSelectedDetail(updated);
      notify.success({ title: 'Case updated', message: `${updated.case.caseNumber} saved.` });
      await loadAll();
    } catch (err) {
      notify.error({ title: 'Update failed', message: err instanceof Error ? err.message : 'Unable to update case.' });
    } finally {
      setBusy(false);
    }
  };

  const handleLogActivity = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedDetail) return;
    if (!activityNotes.trim()) {
      notify.error({ title: 'Required field', message: 'Enter follow-up notes.' });
      return;
    }
    setBusy(true);
    try {
      await apiSend<ActivityLog>('POST', `/api/collections/cases/${selectedDetail.case.id}/activities`, {
        channel: activityChannel,
        outcome: activityOutcome,
        notes: activityNotes.trim(),
        nextActionDate: activityNextDate || null,
      });
      notify.success({ title: 'Activity logged', message: 'Follow-up activity recorded.' });
      await openCaseDetail(selectedDetail.case.id);
      await loadAll();
    } catch (err) {
      notify.error({ title: 'Log failed', message: err instanceof Error ? err.message : 'Unable to log activity.' });
    } finally {
      setBusy(false);
    }
  };

  const handleCreatePromise = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedDetail) return;
    const major = Number.parseFloat(ptpAmount);
    if (!Number.isFinite(major) || major <= 0) {
      notify.error({ title: 'Invalid amount', message: 'Enter a promised amount greater than zero.' });
      return;
    }
    if (!ptpDate) {
      notify.error({ title: 'Required field', message: 'Select a promised payment date.' });
      return;
    }
    setBusy(true);
    try {
      await apiSend<PromiseRecord>('POST', `/api/collections/cases/${selectedDetail.case.id}/promises`, {
        promisedAmountMinorUnits: Math.round(major * 100),
        promisedDate: ptpDate,
        notes: ptpNotes.trim() || null,
      });
      notify.success({ title: 'Promise recorded', message: 'Promise to pay saved and follow-up date updated.' });
      await openCaseDetail(selectedDetail.case.id);
      await loadAll();
    } catch (err) {
      notify.error({ title: 'Save failed', message: err instanceof Error ? err.message : 'Unable to record promise.' });
    } finally {
      setBusy(false);
    }
  };

  const handleUpdatePromiseStatus = async (promiseId: string, status: 'KEPT' | 'BROKEN' | 'CANCELLED') => {
    setBusy(true);
    try {
      await apiSend<PromiseRecord>('PUT', `/api/collections/promises/${promiseId}`, { status });
      notify.success({ title: 'Promise updated', message: `Promise marked ${status.toLowerCase()}.` });
      if (selectedDetail) await openCaseDetail(selectedDetail.case.id);
      await loadAll();
    } catch (err) {
      notify.error({ title: 'Update failed', message: err instanceof Error ? err.message : 'Unable to update promise.' });
    } finally {
      setBusy(false);
    }
  };

  const openRuleModal = (rule?: DunningRule) => {
    if (rule) {
      setEditingRuleId(rule.id);
      setRuleName(rule.name);
      setRuleMinDpd(String(rule.minDaysPastDue));
      setRuleMaxDpd(rule.maxDaysPastDue === null ? '' : String(rule.maxDaysPastDue));
      setRuleChannel(rule.channel);
      setRuleFrequency(String(rule.frequencyDays));
      setRuleTemplate(rule.messageTemplate);
      setRuleActive(rule.isActive);
      setRuleAutoEscalate(rule.autoEscalate);
    } else {
      setEditingRuleId(null);
      setRuleName('');
      setRuleMinDpd('1');
      setRuleMaxDpd('30');
      setRuleChannel('SMS');
      setRuleFrequency('3');
      setRuleTemplate(
        'Dear {memberName}, your loan {accountNumber} is {daysPastDue} days overdue ({overdueAmount}). Please arrange repayment.',
      );
      setRuleActive(true);
      setRuleAutoEscalate(false);
    }
    setRuleModalOpen(true);
  };

  const handleSaveRule = async (event: React.FormEvent) => {
    event.preventDefault();
    const minDpd = Number.parseInt(ruleMinDpd, 10);
    const maxDpd = ruleMaxDpd.trim() ? Number.parseInt(ruleMaxDpd, 10) : null;
    const freq = Number.parseInt(ruleFrequency, 10);
    if (!ruleName.trim() || !Number.isFinite(minDpd) || minDpd < 1 || !Number.isFinite(freq) || freq < 1) {
      notify.error({ title: 'Invalid rule', message: 'Provide a name, min DPD >= 1, and frequency >= 1 day.' });
      return;
    }
    setBusy(true);
    try {
      const payload = {
        name: ruleName.trim(),
        minDaysPastDue: minDpd,
        maxDaysPastDue: maxDpd,
        channel: ruleChannel,
        frequencyDays: freq,
        messageTemplate: ruleTemplate.trim(),
        isActive: ruleActive,
        autoEscalate: ruleAutoEscalate,
      };
      if (editingRuleId) {
        await apiSend<DunningRule>('PUT', `/api/collections/dunning-rules/${editingRuleId}`, payload);
        notify.success({ title: 'Rule updated', message: `${ruleName.trim()} saved.` });
      } else {
        await apiSend<DunningRule>('POST', '/api/collections/dunning-rules', payload);
        notify.success({ title: 'Rule created', message: `${ruleName.trim()} created.` });
      }
      setRuleModalOpen(false);
      await loadAll();
    } catch (err) {
      notify.error({ title: 'Save failed', message: err instanceof Error ? err.message : 'Unable to save dunning rule.' });
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDeleteRule = async () => {
    if (!deleteRuleTarget) return;
    setBusy(true);
    try {
      await apiSend('DELETE', `/api/collections/dunning-rules/${deleteRuleTarget.id}`);
      notify.success({ title: 'Rule deleted', message: `${deleteRuleTarget.name} removed.` });
      setDeleteRuleTarget(null);
      await loadAll();
    } catch (err) {
      notify.error({ title: 'Delete failed', message: err instanceof Error ? err.message : 'Unable to delete rule.' });
    } finally {
      setBusy(false);
    }
  };

  const handleRunDunning = async () => {
    setBusy(true);
    try {
      const result = await apiSend<RunDunningResult>('POST', '/api/collections/dunning/run', { asOfDate: todayIso() });
      notify.success({
        title: 'Dunning run complete',
        message: `Matched ${result.casesMatched} case(s), queued ${result.messagesEnqueued} reminder(s), skipped ${result.skippedAlreadySent} duplicate(s), escalated ${result.casesEscalated}.`,
      });
      await loadAll();
      if (selectedDetail) await openCaseDetail(selectedDetail.case.id);
    } catch (err) {
      notify.error({ title: 'Dunning failed', message: err instanceof Error ? err.message : 'Unable to run dunning rules.' });
    } finally {
      setBusy(false);
    }
  };

  if (forbidden) return <ForbiddenState />;
  if (loading && !summary) return <LoadingState label="Loading collections workbench…" />;
  if (error) return <ErrorState message={error} onRetry={() => void loadAll()} />;

  return (
    <div className="page account-form-page">
      <PageHeader
        title="Collections"
        description="Manage delinquent loan cases, promises to pay, officer follow-ups, and automated dunning reminders."
      />

      {summary && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
            gap: 12,
            marginBottom: 16,
          }}
        >
          <div className="card" style={{ padding: '12px 14px' }}>
            <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Open cases</div>
            <div style={{ fontSize: 22, fontWeight: 600, marginTop: 4 }}>{summary.openCases}</div>
          </div>
          <div className="card" style={{ padding: '12px 14px' }}>
            <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Escalated / critical</div>
            <div style={{ fontSize: 22, fontWeight: 600, marginTop: 4, color: summary.escalatedOrCriticalCases > 0 ? '#b42318' : 'inherit' }}>
              {summary.escalatedOrCriticalCases}
            </div>
          </div>
          <div className="card" style={{ padding: '12px 14px' }}>
            <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Pending promises</div>
            <div style={{ fontSize: 22, fontWeight: 600, marginTop: 4 }}>{summary.pendingPromises}</div>
          </div>
          <div className="card" style={{ padding: '12px 14px' }}>
            <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Broken promises</div>
            <div style={{ fontSize: 22, fontWeight: 600, marginTop: 4, color: summary.brokenPromises > 0 ? '#b54708' : 'inherit' }}>
              {summary.brokenPromises}
            </div>
          </div>
          <div className="card" style={{ padding: '12px 14px' }}>
            <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>Total overdue</div>
            <div style={{ fontSize: 20, fontWeight: 600, marginTop: 4 }}>{money(summary.totalOverdueMinorUnits)}</div>
          </div>
        </div>
      )}

      <PageTabs ariaLabel="Collections workbench sections" options={TABS} value={tab} onChange={setTab} />

      {tab === 'cases' && (
        <div className="card" style={{ padding: 16, marginTop: 12 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 14 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'flex-end' }}>
              <label className="account-form-field" style={{ minWidth: 200 }}>
                Search
                <input
                  type="search"
                  placeholder="Case, loan, or member…"
                  value={caseSearch}
                  onChange={(event) => setCaseSearch(event.target.value)}
                />
              </label>
              <div className="account-form-field" style={{ minWidth: 165 }}>
                <PopupSelect
                  label="Status"
                  ariaLabel="Status filter"
                  value={caseStatusFilter}
                  options={CASE_STATUS_FILTERS}
                  onChange={setCaseStatusFilter}
                />
              </div>
              <div className="account-form-field" style={{ minWidth: 155 }}>
                <PopupSelect
                  label="Priority"
                  ariaLabel="Priority filter"
                  value={casePriorityFilter}
                  options={PRIORITY_FILTERS}
                  onChange={setCasePriorityFilter}
                />
              </div>
            </div>
            {canEdit && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <ActionButton type="button" icon={<RefreshCw />} className="button-secondary" disabled={busy} onClick={() => void handleSyncDelinquent()}>
                  Sync delinquent
                </ActionButton>
                <ActionButton type="button" icon={<Play />} className="button-secondary" disabled={busy} onClick={() => void handleRunDunning()}>
                  Run dunning
                </ActionButton>
                <ActionButton type="button" icon={<Plus />} className="button-primary" disabled={busy} onClick={() => setOpenCaseModal(true)}>
                  Open case
                </ActionButton>
              </div>
            )}
          </div>

          {filteredCases.length === 0 ? (
            <EmptyState
              title="No collection cases"
              description="Click Sync delinquent to detect overdue loans or Open case to track a loan manually."
            />
          ) : (
            <div className="account-form-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Case #</th>
                    <th>Loan</th>
                    <th>Member</th>
                    <th>DPD / Bucket</th>
                    <th>Overdue</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Next follow-up</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCases.map((row) => (
                    <tr key={row.id} {...clickableRowProps(() => { void openCaseDetail(row.id); })}>
                      <td>{row.caseNumber}</td>
                      <td>{row.accountNumber}</td>
                      <td>{row.memberName}</td>
                      <td>{row.daysPastDue} DPD ({row.agingBucket})</td>
                      <td>{money(row.overdueAmountMinorUnits)}</td>
                      <td>
                        <span
                          style={{
                            ...statusBadgeStyle(row.priority),
                            display: 'inline-block',
                            padding: '2px 8px',
                            borderWidth: 1,
                            borderStyle: 'solid',
                            borderRadius: 999,
                            fontSize: 11,
                            fontWeight: 600,
                          }}
                        >
                          {row.priority}
                        </span>
                      </td>
                      <td>
                        <span
                          style={{
                            ...statusBadgeStyle(row.status),
                            display: 'inline-block',
                            padding: '2px 8px',
                            borderWidth: 1,
                            borderStyle: 'solid',
                            borderRadius: 999,
                            fontSize: 11,
                            fontWeight: 600,
                          }}
                        >
                          {formatStatusLabel(row.status)}
                        </span>
                      </td>
                      <td>{row.nextFollowUpDate ?? '—'}</td>
                      <td>
                        <ActionButton
                          type="button"
                          icon={<PhoneCall />}
                          className="button-secondary"
                          disabled={detailLoading}
                          onClick={() => void openCaseDetail(row.id)}
                        >
                          Manage
                        </ActionButton>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === 'promises' && (
        <div className="card" style={{ padding: 16, marginTop: 12 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 14 }}>
            <div className="account-form-field" style={{ minWidth: 180 }}>
              <PopupSelect
                label="Promise status"
                ariaLabel="Promise status filter"
                value={promiseFilter}
                options={PROMISE_FILTERS}
                onChange={setPromiseFilter}
              />
            </div>
          </div>

          {promises.length === 0 ? (
            <EmptyState
              title="No promises to pay"
              description="Open a collection case and record a borrower promise to pay to track it here."
            />
          ) : (
            <div className="account-form-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Case #</th>
                    <th>Loan</th>
                    <th>Member</th>
                    <th>Promised amount</th>
                    <th>Due date</th>
                    <th>Paid</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {promises.map((row) => (
                    <tr key={row.id} {...clickableRowProps(() => setViewingPromise(row))}>
                      <td>{row.caseNumber}</td>
                      <td>{row.accountNumber}</td>
                      <td>{row.memberName}</td>
                      <td>{money(row.promisedAmountMinorUnits)}</td>
                      <td>{row.promisedDate}</td>
                      <td>{money(row.actualPaidMinorUnits)}</td>
                      <td>
                        <span
                          style={{
                            ...statusBadgeStyle(row.status),
                            display: 'inline-block',
                            padding: '2px 8px',
                            borderWidth: 1,
                            borderStyle: 'solid',
                            borderRadius: 999,
                            fontSize: 11,
                            fontWeight: 600,
                          }}
                        >
                          {row.status}
                        </span>
                      </td>
                      <td>
                        {canEdit && row.status === 'PENDING' ? (
                          <div style={{ display: 'flex', gap: 6 }}>
                            <ActionButton type="button" icon={<CheckCircle2 />} className="button-secondary" disabled={busy} onClick={() => void handleUpdatePromiseStatus(row.id, 'KEPT')}>
                              Kept
                            </ActionButton>
                            <ActionButton type="button" icon={<XCircle />} className="button-secondary" disabled={busy} onClick={() => void handleUpdatePromiseStatus(row.id, 'BROKEN')}>
                              Broken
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
      )}

      {tab === 'dunning' && (
        <div className="card" style={{ padding: 16, marginTop: 12 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <p className="account-form-note">
              Active rules enqueue idempotent reminders to the Outbox queue for matching open cases.
            </p>
            {canEdit && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <ActionButton type="button" icon={<Play />} className="button-secondary" disabled={busy} onClick={() => void handleRunDunning()}>
                  Run dunning now
                </ActionButton>
                <ActionButton type="button" icon={<Plus />} className="button-primary" disabled={busy} onClick={() => openRuleModal()}>
                  Add rule
                </ActionButton>
              </div>
            )}
          </div>

          {rules.length === 0 ? (
            <EmptyState
              title="No dunning rules"
              description="Add an SMS or email reminder rule to automate overdue borrower follow-ups."
            />
          ) : (
            <div className="account-form-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Rule name</th>
                    <th>DPD range</th>
                    <th>Channel</th>
                    <th>Frequency</th>
                    <th>Auto-escalate</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rules.map((rule) => (
                    <tr key={rule.id} {...clickableRowProps(() => setViewingRule(rule))}>
                      <td>{rule.name}</td>
                      <td>{rule.minDaysPastDue} – {rule.maxDaysPastDue ?? '∞'} DPD</td>
                      <td>{rule.channel}</td>
                      <td>Every {rule.frequencyDays}d</td>
                      <td>{rule.autoEscalate ? 'Yes' : 'No'}</td>
                      <td>{rule.isActive ? 'Active' : 'Paused'}</td>
                      <td>
                        {canEdit ? (
                          <div style={{ display: 'flex', gap: 6 }}>
                            <ActionButton type="button" icon={<Pencil />} className="button-secondary" onClick={() => openRuleModal(rule)}>
                              Edit
                            </ActionButton>
                            <ActionButton type="button" icon={<Trash2 />} className="button-secondary" onClick={() => setDeleteRuleTarget(rule)}>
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
      )}

      <RecordDetailModal
        open={viewingPromise !== null}
        title="Promise to pay details"
        onClose={() => setViewingPromise(null)}
        sections={viewingPromise ? [{
          title: 'Promise summary',
          fields: [
            { label: 'Case number', value: viewingPromise.caseNumber },
            { label: 'Loan account', value: viewingPromise.accountNumber },
            { label: 'Member', value: viewingPromise.memberName },
            { label: 'Promised amount', value: money(viewingPromise.promisedAmountMinorUnits) },
            { label: 'Due date', value: viewingPromise.promisedDate },
            { label: 'Paid so far', value: money(viewingPromise.actualPaidMinorUnits) },
            { label: 'Status', value: viewingPromise.status },
          ],
        }] : []}
      />
      <RecordDetailModal
        open={viewingRule !== null}
        title={viewingRule ? viewingRule.name : 'Dunning rule details'}
        onClose={() => setViewingRule(null)}
        sections={viewingRule ? [{
          title: 'Rule configuration',
          fields: [
            { label: 'Rule name', value: viewingRule.name },
            { label: 'DPD window', value: `${viewingRule.minDaysPastDue} – ${viewingRule.maxDaysPastDue ?? '∞'} DPD` },
            { label: 'Channel', value: viewingRule.channel },
            { label: 'Frequency', value: `Every ${viewingRule.frequencyDays} days` },
            { label: 'Auto escalate', value: viewingRule.autoEscalate ? 'Yes' : 'No' },
            { label: 'Status', value: viewingRule.isActive ? 'Active' : 'Paused' },
          ],
        }] : []}
        actions={viewingRule && canEdit ? (
          <ActionButton
            type="button"
            icon={<Pencil />}
            className="button-primary"
            onClick={() => {
              const target = viewingRule;
              setViewingRule(null);
              openRuleModal(target);
            }}
          >
            Edit rule
          </ActionButton>
        ) : undefined}
      />

      <DialogShell
        title="Open collection case"
        open={openCaseModal}
        onClose={() => setOpenCaseModal(false)}
        footer={
          <>
            <ActionButton type="button" icon={<X />} className="button-secondary" onClick={() => setOpenCaseModal(false)}>Cancel</ActionButton>
            <ActionButton type="submit" form="open-collection-case-form" icon={<Plus />} className="button-primary" disabled={busy}>
              Create case
            </ActionButton>
          </>
        }
      >
        <form id="open-collection-case-form" className="account-form-grid" onSubmit={(e) => void handleCreateCase(e)}>
          <div className="account-form-field account-form-field-full">
            <label htmlFor="collections-new-loan">Loan account</label>
            <SearchableSelect
              id="collections-new-loan"
              aria-label="Loan account"
              value={newLoanId}
              placeholder="Select loan account…"
              options={openableLoanOptions}
              onChange={setNewLoanId}
            />
          </div>
          <div className="account-form-field">
            <PopupSelect
              label="Priority"
              ariaLabel="Case priority"
              value={newPriority}
              options={PRIORITY_OPTIONS}
              onChange={setNewPriority}
              floatingMenu
            />
          </div>
          <div className="account-form-field">
            <span>Next follow-up date</span>
            <DatePicker ariaLabel="Next follow-up date" value={newFollowUpDate} onChange={setNewFollowUpDate} />
          </div>
          <label className="account-form-field account-form-field-full">
            Summary
            <textarea
              placeholder="Reason for opening this case or initial assessment…"
              value={newSummary}
              onChange={(event) => setNewSummary(event.target.value)}
            />
          </label>
        </form>
      </DialogShell>

      <DialogShell
        title={selectedDetail ? `Case ${selectedDetail.case.caseNumber} — ${selectedDetail.case.memberName}` : 'Case detail'}
        open={Boolean(selectedDetail)}
        onClose={() => setSelectedDetail(null)}
        size="lg"
        footer={
          <ActionButton type="button" icon={<X />} className="button-secondary" onClick={() => setSelectedDetail(null)}>
            Close
          </ActionButton>
        }
      >
        {selectedDetail && (
          <div style={{ display: 'grid', gap: 18 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 10 }}>
              <div><div className="account-form-note">Loan</div><strong>{selectedDetail.case.accountNumber}</strong></div>
              <div><div className="account-form-note">Loan status</div><strong>{selectedDetail.loanStatus}</strong></div>
              <div><div className="account-form-note">Delinquency</div><strong>{selectedDetail.case.daysPastDue} DPD ({selectedDetail.case.agingBucket})</strong></div>
              <div><div className="account-form-note">Overdue</div><strong>{money(selectedDetail.case.overdueAmountMinorUnits)}</strong></div>
              <div><div className="account-form-note">Balance</div><strong>{money(selectedDetail.loanBalanceMinorUnits)}</strong></div>
            </div>

            {canEdit && (
              <form className="card account-form-grid" style={{ padding: 12 }} onSubmit={(e) => void handleUpdateCase(e)}>
                <div className="account-form-field">
                  <PopupSelect
                    label="Status"
                    ariaLabel="Update case status"
                    value={editStatus}
                    options={CASE_STATUS_OPTIONS}
                    onChange={setEditStatus}
                    floatingMenu
                  />
                </div>
                <div className="account-form-field">
                  <PopupSelect
                    label="Priority"
                    ariaLabel="Update case priority"
                    value={editPriority}
                    options={PRIORITY_OPTIONS}
                    onChange={setEditPriority}
                    floatingMenu
                  />
                </div>
                <div className="account-form-field">
                  <span>Next follow-up</span>
                  <DatePicker ariaLabel="Update follow-up date" value={editNextFollowUp} onChange={setEditNextFollowUp} />
                </div>
                <label className="account-form-field">
                  Summary
                  <input value={editSummary} onChange={(event) => setEditSummary(event.target.value)} />
                </label>
                <div className="account-form-actions account-form-field-full">
                  <ActionButton type="submit" icon={<Save />} className="button-primary" disabled={busy}>
                    Save case
                  </ActionButton>
                </div>
              </form>
            )}

            <div className="card" style={{ padding: 12 }}>
              <h3 style={{ margin: '0 0 10px', fontSize: 14 }}>Promises to pay</h3>
              {canEdit && (
                <form className="account-form-grid" style={{ marginBottom: 12 }} onSubmit={(e) => void handleCreatePromise(e)}>
                  <label className="account-form-field">
                    Promised amount (TZS)
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="10000"
                      value={ptpAmount}
                      onChange={(event) => setPtpAmount(event.target.value)}
                    />
                  </label>
                  <div className="account-form-field">
                    <span>Promised date</span>
                    <DatePicker ariaLabel="Promised date" value={ptpDate} onChange={setPtpDate} />
                  </div>
                  <label className="account-form-field account-form-field-full">
                    Promise notes
                    <input placeholder="Payment channel or commitment details…" value={ptpNotes} onChange={(event) => setPtpNotes(event.target.value)} />
                  </label>
                  <div className="account-form-actions account-form-field-full">
                    <ActionButton type="submit" icon={<Plus />} className="button-secondary" disabled={busy}>
                      Record promise
                    </ActionButton>
                  </div>
                </form>
              )}

              {selectedDetail.promises.length === 0 ? (
                <p className="account-form-note">No promises recorded for this case yet.</p>
              ) : (
                <div className="account-form-table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Amount</th>
                        <th>Due date</th>
                        <th>Status</th>
                        <th>Notes</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedDetail.promises.map((p) => (
                        <tr key={p.id}>
                          <td>{money(p.promisedAmountMinorUnits)}</td>
                          <td>{p.promisedDate}</td>
                          <td>{p.status}</td>
                          <td>{p.notes ?? '—'}</td>
                          <td>
                            {canEdit && p.status === 'PENDING' ? (
                              <div style={{ display: 'flex', gap: 6 }}>
                                <ActionButton type="button" icon={<CheckCircle2 />} className="button-secondary" disabled={busy} onClick={() => void handleUpdatePromiseStatus(p.id, 'KEPT')}>
                                  Kept
                                </ActionButton>
                                <ActionButton type="button" icon={<XCircle />} className="button-secondary" disabled={busy} onClick={() => void handleUpdatePromiseStatus(p.id, 'BROKEN')}>
                                  Broken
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

            <div className="card" style={{ padding: 12 }}>
              <h3 style={{ margin: '0 0 10px', fontSize: 14 }}>Follow-up activity log</h3>
              {canEdit && (
                <form className="account-form-grid" style={{ marginBottom: 12 }} onSubmit={(e) => void handleLogActivity(e)}>
                  <div className="account-form-field">
                    <PopupSelect
                      label="Channel"
                      ariaLabel="Activity channel"
                      value={activityChannel}
                      options={ACTIVITY_CHANNEL_OPTIONS}
                      onChange={setActivityChannel}
                      floatingMenu
                    />
                  </div>
                  <div className="account-form-field">
                    <PopupSelect
                      label="Outcome"
                      ariaLabel="Activity outcome"
                      value={activityOutcome}
                      options={ACTIVITY_OUTCOME_OPTIONS}
                      onChange={setActivityOutcome}
                      floatingMenu
                    />
                  </div>
                  <div className="account-form-field">
                    <span>Next action date</span>
                    <DatePicker ariaLabel="Next action date" value={activityNextDate} onChange={setActivityNextDate} />
                  </div>
                  <label className="account-form-field account-form-field-full">
                    Notes
                    <textarea
                      placeholder="Summarize the borrower call, visit, or message…"
                      value={activityNotes}
                      onChange={(event) => setActivityNotes(event.target.value)}
                    />
                  </label>
                  <div className="account-form-actions account-form-field-full">
                    <ActionButton type="submit" icon={<MessageSquarePlus />} className="button-secondary" disabled={busy}>
                      Log activity
                    </ActionButton>
                  </div>
                </form>
              )}

              {selectedDetail.activities.length === 0 ? (
                <p className="account-form-note">No follow-up activities logged yet.</p>
              ) : (
                <div style={{ display: 'grid', gap: 8 }}>
                  {selectedDetail.activities.map((item) => (
                    <div key={item.id} style={{ padding: '8px 10px', border: '1px solid var(--color-border)', borderRadius: 6 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12, color: 'var(--color-text-muted)' }}>
                        <span><strong>{item.channel}</strong> · {formatStatusLabel(item.outcome)} · {item.actorName ?? 'Staff'}</span>
                        <span>{formatDateTime(item.loggedAt)}</span>
                      </div>
                      <div style={{ marginTop: 4, fontSize: 13 }}>{item.notes}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </DialogShell>

      <DialogShell
        title={editingRuleId ? 'Edit dunning rule' : 'Add dunning rule'}
        open={ruleModalOpen}
        onClose={() => setRuleModalOpen(false)}
        footer={
          <>
            <ActionButton type="button" icon={<X />} className="button-secondary" onClick={() => setRuleModalOpen(false)}>Cancel</ActionButton>
            <ActionButton type="submit" form="dunning-rule-form" icon={<Save />} className="button-primary" disabled={busy}>
              Save rule
            </ActionButton>
          </>
        }
      >
        <form id="dunning-rule-form" className="account-form-grid" onSubmit={(e) => void handleSaveRule(e)}>
          <label className="account-form-field account-form-field-full">
            Rule name
            <input value={ruleName} placeholder="1-30 DPD SMS Reminder" onChange={(event) => setRuleName(event.target.value)} required />
          </label>
          <label className="account-form-field">
            Min DPD
            <input type="number" min="1" value={ruleMinDpd} onChange={(event) => setRuleMinDpd(event.target.value)} required />
          </label>
          <label className="account-form-field">
            Max DPD (optional)
            <input type="number" min="1" value={ruleMaxDpd} onChange={(event) => setRuleMaxDpd(event.target.value)} />
          </label>
          <div className="account-form-field">
            <PopupSelect
              label="Channel"
              ariaLabel="Dunning channel"
              value={ruleChannel}
              options={DUNNING_CHANNEL_OPTIONS}
              onChange={setRuleChannel}
              floatingMenu
            />
          </div>
          <label className="account-form-field">
            Frequency (days)
            <input type="number" min="1" value={ruleFrequency} onChange={(event) => setRuleFrequency(event.target.value)} required />
          </label>
          <label className="account-form-field account-form-field-full">
            Message template
            <textarea value={ruleTemplate} onChange={(event) => setRuleTemplate(event.target.value)} required />
            <span className="account-form-note">
              Placeholders: {'{memberName}'}, {'{accountNumber}'}, {'{daysPastDue}'}, {'{overdueAmount}'}
            </span>
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
            <input type="checkbox" checked={ruleActive} onChange={(event) => setRuleActive(event.target.checked)} />
            Active
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
            <input type="checkbox" checked={ruleAutoEscalate} onChange={(event) => setRuleAutoEscalate(event.target.checked)} />
            Auto-escalate case
          </label>
        </form>
      </DialogShell>

      <DialogShell
        title="Delete dunning rule"
        open={Boolean(deleteRuleTarget)}
        onClose={() => setDeleteRuleTarget(null)}
        footer={
          <>
            <ActionButton type="button" icon={<X />} className="button-secondary" onClick={() => setDeleteRuleTarget(null)}>Cancel</ActionButton>
            <ActionButton type="button" icon={<Trash2 />} className="button-primary" disabled={busy} onClick={() => void handleConfirmDeleteRule()}>
              Delete
            </ActionButton>
          </>
        }
      >
        <p style={{ margin: 0 }}>
          Remove dunning rule <strong>{deleteRuleTarget?.name}</strong>? Existing outbox messages and logged activities are kept.
        </p>
      </DialogShell>
    </div>
  );
}
