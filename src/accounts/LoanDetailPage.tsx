import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { apiGet, apiGetCached, apiSend, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { PageTabs } from '../ui/PageTabs';
import { DatePicker } from '../ui/DatePicker';
import { DialogShell } from '../ui/DialogShell';
import { PopupSelect } from '../ui/PopupSelect';
import { usePagedRows } from '../ui/Pagination';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { RecordViewer } from '../ui/record-viewer/RecordViewer';
import type { ViewerItem, ViewerSection } from '../ui/record-viewer/types';
import { useAuth } from '../session/AuthProvider';
import { useRouter } from '../routing/router';
import { formatEnum } from '../ui/enumLabels';
import { downloadCsv } from '../ui/download';
import { formatDate as formatSharedDate, formatDateTime } from '../ui/format';
import { notify } from '../ui/notify';
import { createLoanViewerItems, type LoanApplicationDocumentRow } from './loanDocumentViewerItems';
import TransactionDialog from './TransactionDialog';
import { AlertTriangle, Ban, Banknote, CalendarClock, Check, CheckCircle2, CircleDollarSign, Download, Pencil, Plus, Printer, Save, Upload, X } from 'lucide-react';
import '../settings/branches.css';
import '../accounts/loan-applications.css';
import '../client-preview-dialog.css';

type LoanCharge = {
  id: string;
  chargeName: string;
  chargeFeeType: string;
  component: string;
  value: number;
  paymentMode: string;
  amountPaid?: number;
  paymentTransactionId?: string | null;
  reversalTransactionId?: string | null;
  waiverMakerUserId?: string | null;
  waiverCheckerUserId?: string | null;
  waiverReason?: string | null;
  dueDate?: string | null;
  status?: string;
};

function loanChargeStatusLabel(status?: string): string {
  switch ((status ?? 'ASSESSED').toUpperCase()) {
    case 'ASSESSED': return 'Assessed';
    case 'PAYMENT_PENDING': return 'Payment pending approval';
    case 'PAID': return 'Paid';
    case 'WAIVER_PENDING': return 'Waiver pending approval';
    case 'WAIVED': return 'Waived';
    case 'REVERSAL_PENDING': return 'Reversal pending approval';
    case 'REVERSED': return 'Reversed';
    default: return 'Pending review';
  }
}

type LoanDetailView = {
  id: string;
  loanApplicationId?: string | null;
  accountNumber: string;
  memberName: string;
  clientId: string;
  productName: string;
  loanOfficerName: string;
  status: string;
  tenure: number;
  tenureUnit: string;
  loanAmount: number;
  balance: number;
  disbursedPrincipalMinorUnits: number;
  repaidPrincipalMinorUnits: number;
  accruedInterestMinorUnits?: number;
  provisionedMinorUnits: number;
  overdueDays: number;
  provisioningStatus: string | null;
  createdAt: string;
  installmentStartDate?: string | null;
  branchId?: string | null;
  minimumLoanAmount: number;
  maximumLoanAmount: number;
  gracePeriod: number;
  interestOnGracePeriod: boolean;
  multiplierOnSavings: number;
  multiplierOnShares: number;
  beforeDueDateNotificationDays: number;
  gracePeriodBeforeArrear: number;
  overDueDateNotificationDays: number;
  daysBeforeNPA: number;
  afterDefaultNotificationDays: number;
  loanProvisioning: string | null;
  enableMultipleDisbursements: boolean;
  enableMultipleLoans: boolean;
  quickLoan: boolean;
  excludeHolidaysOnArrears: boolean;
  interestRate: number;
  interestRateType: string;
  interestRatePeriod: string | null;
  interestRateCalculationMethod: string;
  fixedYearlyInterest: boolean;
  configureType: string;
  accrualInterestCalculationTerm: string;
  accrueInterestAfterMaturity: boolean;
  capOnPrincipalBorrowed: number | null;
  repaymentStrategy: string;
  advancePaymentStrategy: string | null;
  advancePaymentsAdjustment: string;
  preClosureInterestCalculation: string | null;
  recalculateInterestOnRepayment: boolean;
  recalculateInterestOnAccrual: boolean;
  interestCompoundingOn: string | null;
  guarantors: string;
  minimumGuarantors: number;
  collateralType: string;
  collateralRatio: number;
  charges: LoanCharge[];
};

type LoanScheduleRow = {
  id: string;
  sequence: number;
  dueDate: string;
  principalDueMinorUnits: number;
  interestDueMinorUnits: number;
  chargesDueMinorUnits: number;
  penaltiesDueMinorUnits: number;
  principalPaidMinorUnits: number;
  interestPaidMinorUnits: number;
  chargesPaidMinorUnits: number;
  penaltiesPaidMinorUnits: number;
};

function scheduleRowStatus(item: LoanScheduleRow): 'Paid' | 'Pending' {
  const due = item.principalDueMinorUnits + item.interestDueMinorUnits + item.chargesDueMinorUnits + item.penaltiesDueMinorUnits;
  const paid = item.principalPaidMinorUnits + item.interestPaidMinorUnits + item.chargesPaidMinorUnits + item.penaltiesPaidMinorUnits;
  return due > 0 && paid >= due ? 'Paid' : 'Pending';
}

type ScheduleRevision = { id: string; revisionNumber: number; reason: string; createdAt: string; scheduleJson: string };

function readRevisionSchedule(json: string): LoanScheduleRow[] | null {
  try {
    const rows: unknown = JSON.parse(json);
    if (!Array.isArray(rows)) return null;
    const result: LoanScheduleRow[] = [];
    for (const row of rows) {
      if (!row || typeof row !== 'object') return null;
      const { Id, Sequence, DueDate, PrincipalDueMinorUnits, InterestDueMinorUnits, ChargesDueMinorUnits,
        PenaltiesDueMinorUnits, PrincipalPaidMinorUnits, InterestPaidMinorUnits, ChargesPaidMinorUnits,
        PenaltiesPaidMinorUnits } = row;
      if (typeof Id !== 'string' || typeof DueDate !== 'string' ||
        ![Sequence, PrincipalDueMinorUnits, InterestDueMinorUnits, ChargesDueMinorUnits, PenaltiesDueMinorUnits,
          PrincipalPaidMinorUnits, InterestPaidMinorUnits, ChargesPaidMinorUnits, PenaltiesPaidMinorUnits]
          .every((value) => typeof value === 'number' && Number.isSafeInteger(value))) return null;
      result.push({ id: Id, sequence: Sequence, dueDate: DueDate,
        principalDueMinorUnits: PrincipalDueMinorUnits, interestDueMinorUnits: InterestDueMinorUnits,
        chargesDueMinorUnits: ChargesDueMinorUnits, penaltiesDueMinorUnits: PenaltiesDueMinorUnits,
        principalPaidMinorUnits: PrincipalPaidMinorUnits, interestPaidMinorUnits: InterestPaidMinorUnits,
        chargesPaidMinorUnits: ChargesPaidMinorUnits, penaltiesPaidMinorUnits: PenaltiesPaidMinorUnits });
    }
    return result;
  } catch {
    return null;
  }
}

type LoanGuarantorRow = {
  id: string;
  guarantorClientId: string;
  guaranteedAmountMinorUnits: number;
  createdAt: string;
  guarantorName?: string;
};

type RecoveryNotice = {
  id: string;
  issuedOn: string;
  earliestRecoveryOn: string;
  deliveryMethod: string;
  evidenceReference: string;
  status: string;
};

type TransactionRow = {
  id: string;
  number: string;
  type: string;
  category: string;
  status: string;
  amountMinorUnits: number;
  loanAccountId?: string | null;
  loanOperation?: string | null;
  loanPrincipalMinorUnits: number;
  loanInterestMinorUnits: number;
  loanChargesMinorUnits: number;
  loanPenaltiesMinorUnits: number;
  currency: string;
  reference: string;
  narration: string;
  valueDate: string;
  sourceReference: string;
  createdAt: string;
};

type AuditEventRow = {
  id: string;
  eventType?: string;
  action?: string;
  entityName?: string;
  entityType?: string | null;
  entityId?: string | null;
  outcome?: string;
  occurredAt?: string;
  actorUserId?: string;
  targetUserId?: string;
  actorName?: string;
  description?: string;
  details?: string;
  changes?: string;
};

type ClientRow = {
  id: string;
  fullName?: string;
  referenceNo?: string;
  memberNo?: string;
  branchId?: string;
  branchName?: string;
};

type LoanApplicationRow = {
  id: string;
  createdDate?: string;
  installmentStartDate?: string | null;
  paymentDestination?: string;
  economicSector?: string | null;
  subEconomicSector?: string | null;
  subSubEconomicSector?: string | null;
  debtCapacity?: number | null;
  purpose?: string | null;
  description?: string | null;
  bankName?: string | null;
  bankAccountName?: string | null;
  bankAccountNumber?: string | null;
  mnoProvider?: string | null;
  mnoWalletNumber?: string | null;
  branchName?: string | null;
  memberNo?: string | null;
};

type DocumentRow = LoanApplicationDocumentRow & { uploadedAt?: string | null };
type StandingInstructionRow = { id: string; rule: string; productChargeName: string; sourceProduct: string; sourceAccount: string; status: string; amountMinorUnits: number; frequency: string; interval: number; nextExecutionDate: string; consentReference: string };
type SavingsAccountOption = { id: string; accountNumber: string; accountName?: string | null; status: string; balanceMinorUnits: number };
type StandingLedgerOption = { id: string; code: string; name: string; isActive: boolean; component: 'Principal' | 'Charges' };

type LoanDetailFact = { label: string; value: ReactNode };

function LoanDetailFacts({ items, columns = 3 }: { items: LoanDetailFact[]; columns?: 1 | 2 | 3 }) {
  return (
    <dl className={`loan-detail-facts${columns === 1 ? ' is-one-column' : columns === 2 ? ' is-two-column' : ''}`}>
      {items.map((item) => (
        <div className="loan-detail-fact" key={item.label}>
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

const TABS = ['Summary', 'Transactions', 'Schedule', 'Repayments', 'Charges', 'Guarantors', 'Documents', 'History'] as const;

function localDate(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

function formatDate(value: string | null | undefined): string {
  return value ? formatSharedDate(value) : '—';
}

function formatAmount(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return 'N/A';
  return `TZS ${value.toLocaleString('en-TZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatMinor(minorUnits: number | null | undefined): string {
  if (minorUnits == null || Number.isNaN(minorUnits)) return 'N/A';
  return formatAmount(minorUnits / 100);
}

function money(minorUnits: number): string {
  return `TZS ${(minorUnits / 100).toLocaleString('en-TZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function toMinorUnits(value: string): number | null {
  const normalized = value.trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return null;
  const [whole, fraction = ''] = normalized.split('.');
  const minorUnits = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(minorUnits) ? minorUnits : null;
}

type LoanDetailPageProps = { loanId?: string; onClose?: () => void };

export default function LoanDetailPage({ loanId, onClose }: LoanDetailPageProps) {
  const [loan, setLoan] = useState<LoanDetailView | null>(null);
  const [schedule, setSchedule] = useState<LoanScheduleRow[]>([]);
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [scheduleLoading, setScheduleLoading] = useState(true);
  const [scheduleRevisions, setScheduleRevisions] = useState<ScheduleRevision[]>([]);
  const [selectedRevisionId, setSelectedRevisionId] = useState('');
  const [scheduleStatusFilter, setScheduleStatusFilter] = useState('ALL');
  const [revisionSaving, setRevisionSaving] = useState(false);
  const [standingInstructions, setStandingInstructions] = useState<StandingInstructionRow[]>([]);
  const [standingInstructionDialogOpen, setStandingInstructionDialogOpen] = useState(false);
  const [standingInstructionSaving, setStandingInstructionSaving] = useState(false);
  const [standingInstructionExecuting, setStandingInstructionExecuting] = useState(false);
  const [standingInstructionError, setStandingInstructionError] = useState<string | null>(null);
  const [standingSavingsAccounts, setStandingSavingsAccounts] = useState<SavingsAccountOption[]>([]);
  const [standingLedgers, setStandingLedgers] = useState<StandingLedgerOption[]>([]);
  const [standingInstructionForm, setStandingInstructionForm] = useState({ amountTzs: '', frequency: 'Monthly', interval: '1', nextExecutionDate: localDate(), sourceSavingsAccountId: '', consentReference: '', principalLedgerId: '', chargeIncomeLedgerId: '' });
  const [guarantors, setGuarantors] = useState<LoanGuarantorRow[]>([]);
  const [officerHistory, setOfficerHistory] = useState<Array<{ id: string; loanOfficerName: string; startDate: string; endDate?: string | null }>>([]);
  const [collaterals, setCollaterals] = useState<Array<{ id: string; assetName: string; type: string; currentValuation: number; blockAmount: number; isReleased: boolean; comment?: string | null }>>([]);
  const [disbursements, setDisbursements] = useState<Array<{ id: string; expectedDisbursementDate: string; actualDisbursementDate?: string | null; principalMinorUnits: number; status: string }>>([]);
  const [disbursementDialogOpen, setDisbursementDialogOpen] = useState(false);
  const [disbursementSaving, setDisbursementSaving] = useState(false);
  const [disbursementError, setDisbursementError] = useState<string | null>(null);
  const [disbursementForm, setDisbursementForm] = useState({ expectedDisbursementDate: '', principalTzs: '' });
  const [collateralDialogOpen, setCollateralDialogOpen] = useState(false);
  const [collateralSaving, setCollateralSaving] = useState(false);
  const [collateralError, setCollateralError] = useState<string | null>(null);
  const [collateralForm, setCollateralForm] = useState({ assetName: '', type: '', currentValuation: '', blockAmount: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [recoveryNotices, setRecoveryNotices] = useState<RecoveryNotice[]>([]);
  const [noticeDialogOpen, setNoticeDialogOpen] = useState(false);
  const [noticeIssuedOn, setNoticeIssuedOn] = useState(localDate);
  const [noticeMethod, setNoticeMethod] = useState('LETTER');
  const [noticeEvidenceReference, setNoticeEvidenceReference] = useState('');
  const [noticeSaving, setNoticeSaving] = useState(false);
  const [noticeError, setNoticeError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState(0);
  const [loanTransactionType, setLoanTransactionType] = useState<string | null>(null);
  const [disbursementPending, setDisbursementPending] = useState(false);
  const [viewerItems, setViewerItems] = useState<ViewerItem[] | null>(null);
  const [client, setClient] = useState<ClientRow | null>(null);
  const [application, setApplication] = useState<LoanApplicationRow | null>(null);
  const [transactions, setTransactions] = useState<TransactionRow[]>([]);
  const [auditEvents, setAuditEvents] = useState<AuditEventRow[]>([]);
  const [allLoans, setAllLoans] = useState<LoanDetailView[]>([]);
  const [documents, setDocuments] = useState<DocumentRow[]>([]);
  const [chargeDialogOpen, setChargeDialogOpen] = useState(false);
  const [chargeSaving, setChargeSaving] = useState(false);
  const [chargeError, setChargeError] = useState<string | null>(null);
  const [chargeWorkflowAction, setChargeWorkflowAction] = useState<'waive' | 'reverse' | 'waiver-reject' | null>(null);
  const [chargeWorkflowTarget, setChargeWorkflowTarget] = useState<LoanCharge | null>(null);
  const [chargeWorkflowReason, setChargeWorkflowReason] = useState('');
  const [chargeWorkflowSaving, setChargeWorkflowSaving] = useState(false);
  const [chargeWorkflowError, setChargeWorkflowError] = useState<string | null>(null);
  const [chargeForm, setChargeForm] = useState({ chargeName: '', paymentMode: 'Payment Upon Processing And Disbursement', chargeFeeType: 'Percentage', component: 'Loan Amount', value: '' });
  const [guarantorDialogOpen, setGuarantorDialogOpen] = useState(false);
  const [guarantorAmendOpen, setGuarantorAmendOpen] = useState(false);
  const [guarantorAmendTarget, setGuarantorAmendTarget] = useState<string | null>(null);
  const [guarantorAmendAmount, setGuarantorAmendAmount] = useState('');
  const [guarantorAmendSaving, setGuarantorAmendSaving] = useState(false);
  const [guarantorAmendError, setGuarantorAmendError] = useState<string | null>(null);
  const [guarantorSaving, setGuarantorSaving] = useState(false);
  const [guarantorError, setGuarantorError] = useState<string | null>(null);
  const [guarantorForm, setGuarantorForm] = useState({ guarantorClientId: '', amountTzs: '' });
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [uploadSaving, setUploadSaving] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadType, setUploadType] = useState('');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const loadedSectionsRef = useRef<Set<string>>(new Set());
  const loadedLoanIdRef = useRef<string | undefined>(undefined);
  if (loadedLoanIdRef.current !== loanId) {
    loadedLoanIdRef.current = loanId;
    loadedSectionsRef.current = new Set();
  }
  const { can, user } = useAuth();
  const { navigate } = useRouter();
  const selectedRevision = scheduleRevisions.find((revision) => revision.id === selectedRevisionId);
  const revisionSchedule = selectedRevision ? readRevisionSchedule(selectedRevision.scheduleJson) : null;
  const displayedSchedule = selectedRevisionId ? revisionSchedule ?? [] : schedule;
  const filteredSchedule = displayedSchedule.filter((item) => scheduleStatusFilter === 'ALL' || scheduleRowStatus(item).toUpperCase() === scheduleStatusFilter);
  const { visibleRows: visibleSchedule, pagination: schedulePagination } = usePagedRows(filteredSchedule, 'Loan repayment schedule', 'schedule');
  const scheduleTotals = displayedSchedule.reduce((totals, item) => {
    totals.principalDue += item.principalDueMinorUnits;
    totals.interestDue += item.interestDueMinorUnits;
    totals.chargesDue += item.chargesDueMinorUnits;
    totals.penaltiesDue += item.penaltiesDueMinorUnits;
    totals.principalPaid += item.principalPaidMinorUnits;
    totals.interestPaid += item.interestPaidMinorUnits;
    totals.chargesPaid += item.chargesPaidMinorUnits;
    totals.penaltiesPaid += item.penaltiesPaidMinorUnits;
    return totals;
  }, { principalDue: 0, interestDue: 0, chargesDue: 0, penaltiesDue: 0, principalPaid: 0, interestPaid: 0, chargesPaid: 0, penaltiesPaid: 0 });
  const scheduleTotalDue = scheduleTotals.principalDue + scheduleTotals.interestDue + scheduleTotals.chargesDue + scheduleTotals.penaltiesDue;
  const scheduleTotalPaid = scheduleTotals.principalPaid + scheduleTotals.interestPaid + scheduleTotals.chargesPaid + scheduleTotals.penaltiesPaid;
  const { visibleRows: visibleCharges, pagination: chargesPagination } = usePagedRows(loan?.charges ?? [], 'Loan charges', 'charges');

  const close = useCallback(() => {
    if (onClose) onClose(); else window.history.back();
  }, [onClose]);

  const load = useCallback(async () => {
    if (!loanId) return;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    setForbidden(false);
    setScheduleLoading(true);
    setScheduleError(null);
    try {
      const [res, scheduleRes] = await Promise.all([
        fetch(`/api/access/loan-accounts/${loanId}`, { credentials: 'include', signal: controller.signal }),
        fetch(`/api/access/loan-accounts/${loanId}/schedule`, { credentials: 'include', signal: controller.signal }),
      ]);
      if (!res.ok) {
        if (res.status === 403) setForbidden(true);
        else if (res.status === 404) setError('Loan not found.');
        else setError('Could not load loan details.');
        return;
      }
      const data = await res.json();
      if (controller.signal.aborted) return;
      setLoan(data);
      if (scheduleRes.ok) setSchedule(await scheduleRes.json());
      else { setSchedule([]); setScheduleError(scheduleRes.status === 403 ? 'Your role cannot view the repayment schedule.' : 'Could not load the repayment schedule.'); }
      loadedSectionsRef.current.clear();
    } catch {
      if (controller.signal.aborted) return;
      setError('Could not load loan details.');
    } finally {
      if (!controller.signal.aborted) { setScheduleLoading(false); setLoading(false); }
    }
  }, [loanId]);

  useEffect(() => { void load(); return () => controllerRef.current?.abort(); }, [load]);

  // Tab 1 (Transactions) & Tab 3 (Repayments)
  useEffect(() => {
    if (!loanId || (activeTab !== 1 && activeTab !== 3) || loadedSectionsRef.current.has('transactions')) return;
    loadedSectionsRef.current.add('transactions');
    const controller = new AbortController();
    fetch(`/api/transactions?loanAccountId=${loanId}`, { credentials: 'include', signal: controller.signal })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => { if (!controller.signal.aborted && Array.isArray(d)) setTransactions(d); })
      .catch(() => { loadedSectionsRef.current.delete('transactions'); });
    return () => controller.abort();
  }, [loanId, activeTab]);

  // Tab 2 (Schedule) revisions
  useEffect(() => {
    if (!loanId || activeTab !== 2 || loadedSectionsRef.current.has('revisions')) return;
    loadedSectionsRef.current.add('revisions');
    setSelectedRevisionId('');
    const controller = new AbortController();
    fetch(`/api/access/loan-accounts/${loanId}/schedule/revisions`, { credentials: 'include', signal: controller.signal })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => { if (!controller.signal.aborted && Array.isArray(d)) setScheduleRevisions(d); })
      .catch(() => { loadedSectionsRef.current.delete('revisions'); });
    return () => controller.abort();
  }, [loanId, activeTab]);

  // Tab 5 (Guarantors & Collaterals)
  useEffect(() => {
    if (!loanId || activeTab !== 5 || loadedSectionsRef.current.has('guarantors')) return;
    loadedSectionsRef.current.add('guarantors');
    const controller = new AbortController();
    fetch(`/api/access/loan-accounts/${loanId}/collaterals`, { credentials: 'include', signal: controller.signal })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => { if (!controller.signal.aborted && Array.isArray(d)) setCollaterals(d); })
      .catch(() => {});
    void (async () => {
      try {
        const guarantorRows: LoanGuarantorRow[] = await fetch(`/api/access/loan-accounts/${encodeURIComponent(loanId)}/guarantors`, { credentials: 'include', signal: controller.signal })
          .then((r) => (r.ok ? r.json() : []));
        if (controller.signal.aborted) return;
        const rows = Array.isArray(guarantorRows) ? guarantorRows : [];
        if (rows.some((row) => !row.guarantorName)) {
          const clients = await apiGetCached<ClientRow[]>('/api/clients', 60_000, controller.signal).catch(() => []);
          if (controller.signal.aborted) return;
          const nameById = new Map<string, string>((Array.isArray(clients) ? clients : []).map((c: ClientRow) => [String(c.id), String(c.fullName ?? '')]));
          setGuarantors(rows.map((row) => ({ ...row, guarantorName: row.guarantorName || nameById.get(String(row.guarantorClientId)) })));
        } else {
          setGuarantors(rows);
        }
      } catch {
        loadedSectionsRef.current.delete('guarantors');
      }
    })();
    return () => controller.abort();
  }, [loanId, activeTab]);

  // Tab 6 (Documents)
  useEffect(() => {
    if (!loan?.loanApplicationId || activeTab !== 6 || loadedSectionsRef.current.has('documents')) return;
    loadedSectionsRef.current.add('documents');
    const controller = new AbortController();
    fetch(`/api/access/loan-applications/${loan.loanApplicationId}/documents`, { credentials: 'include', signal: controller.signal })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => { if (!controller.signal.aborted && Array.isArray(d)) setDocuments(d); })
      .catch(() => { loadedSectionsRef.current.delete('documents'); });
    return () => controller.abort();
  }, [loan?.loanApplicationId, activeTab]);

  // Tab 7 (History & Recovery Notices)
  useEffect(() => {
    if (!loanId || activeTab !== 7 || loadedSectionsRef.current.has('history')) return;
    loadedSectionsRef.current.add('history');
    const controller = new AbortController();
    apiGet<RecoveryNotice[]>(`/api/access/loan-accounts/${encodeURIComponent(loanId)}/recovery-notices`, controller.signal)
      .then((rows) => { if (!controller.signal.aborted) setRecoveryNotices(rows); })
      .catch(() => { if (!controller.signal.aborted) setRecoveryNotices([]); });
    fetch(`/api/access/loan-accounts/${loanId}/audit-events`, { credentials: 'include', signal: controller.signal })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => { if (!controller.signal.aborted && Array.isArray(d)) setAuditEvents(d); })
      .catch(() => { if (!controller.signal.aborted) setAuditEvents([]); });
    return () => controller.abort();
  }, [loanId, activeTab]);

  // Tab 0 (Summary) — disbursements, officer history, standing instructions
  useEffect(() => {
    if (!loanId) return;
    const controller = new AbortController();
    fetch(`/api/access/loan-accounts/${loanId}/disbursements`, { credentials: 'include', signal: controller.signal })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => { if (!controller.signal.aborted && Array.isArray(d)) setDisbursements(d); })
      .catch(() => {});
    fetch(`/api/access/loan-accounts/${loanId}/officer-assignments`, { credentials: 'include', signal: controller.signal })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => { if (!controller.signal.aborted && Array.isArray(d)) setOfficerHistory(d); })
      .catch(() => {});
    fetch(`/api/access/loan-accounts/${loanId}/standing-instructions`, { credentials: 'include', signal: controller.signal })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => { if (!controller.signal.aborted && Array.isArray(d)) setStandingInstructions(d); })
      .catch(() => {});
    return () => controller.abort();
  }, [loanId]);

  useEffect(() => {
    if (!loan?.clientId) return;
    const controller = new AbortController();
    fetch(`/api/access/loan-accounts?clientId=${encodeURIComponent(loan.clientId)}`, { credentials: 'include', signal: controller.signal })
      .then((r) => (r.ok ? r.json() : []))
      .then((rows) => { if (!controller.signal.aborted && Array.isArray(rows)) setAllLoans(rows); })
      .catch(() => {});
    fetch(`/api/clients/${loan.clientId}`, { credentials: 'include', signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((c) => { if (!controller.signal.aborted && c) setClient(c); })
      .catch(() => {});
    return () => controller.abort();
  }, [loan?.clientId]);

  useEffect(() => {
    if (!loan?.loanApplicationId) return;
    const controller = new AbortController();
    fetch(`/api/access/loan-applications/${loan.loanApplicationId}`, { credentials: 'include', signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((a) => { if (!controller.signal.aborted && a) setApplication(a); })
      .catch(() => {});
    return () => controller.abort();
  }, [loan?.loanApplicationId]);

  async function handleStatusTransition(newStatus: string) {
    if (!loanId) return;
    try {
      const updated = await apiSend<LoanDetailView>('POST', `/api/access/loan-accounts/${encodeURIComponent(loanId)}/status`, { status: newStatus });
      setLoan(updated);
      notify.success({ title: 'Success', message: `Status changed to ${formatEnum(newStatus)}.` });
    } catch (cause: unknown) {
      notify.error({ title: 'Error', message: isApiError(cause) ? cause.message : 'Status transition failed.' });
    }
  }

  async function recordRecoveryNotice() {
    if (!loanId || !noticeIssuedOn || !noticeEvidenceReference.trim()) { setNoticeError('Enter the notice date and the external delivery evidence reference.'); return; }
    setNoticeSaving(true); setNoticeError(null);
    try {
      const notice = await apiSend<RecoveryNotice>('POST', `/api/access/loan-accounts/${encodeURIComponent(loanId)}/recovery-notices`, { issuedOn: noticeIssuedOn, deliveryMethod: noticeMethod, evidenceReference: noticeEvidenceReference.trim() });
      setRecoveryNotices((rows) => [notice, ...rows]);
      setNoticeDialogOpen(false); setNoticeEvidenceReference('');
    } catch (cause: unknown) {
      setNoticeError(isApiError(cause) ? cause.message : cause instanceof Error ? cause.message : 'Recovery notice could not be recorded.');
    } finally { setNoticeSaving(false); }
  }

  async function handleAddCharge() {
    if (!loanId || !chargeForm.chargeName.trim() || !chargeForm.value.trim()) { setChargeError('Enter charge name and value.'); return; }
    setChargeSaving(true); setChargeError(null);
    try {
      await apiSend('POST', `/api/access/loan-accounts/${encodeURIComponent(loanId)}/charges`, {
        chargeName: chargeForm.chargeName.trim(),
        paymentMode: chargeForm.paymentMode,
        chargeFeeType: chargeForm.chargeFeeType,
        component: chargeForm.component,
        value: Number(chargeForm.value),
      });
      setChargeDialogOpen(false);
      setChargeForm({ chargeName: '', paymentMode: 'Payment Upon Processing And Disbursement', chargeFeeType: 'Percentage', component: 'Loan Amount', value: '' });
      await load();
    } catch (cause: unknown) {
      setChargeError(isApiError(cause) ? cause.message : cause instanceof Error ? cause.message : 'Charge could not be added.');
    } finally { setChargeSaving(false); }
  }

  async function payLoanCharge(charge: LoanCharge) {
    if (!loanId) return;
    try {
      await apiSend('POST', `/api/access/loan-accounts/${encodeURIComponent(loanId)}/charges/${encodeURIComponent(charge.id)}/pay`, {
        idempotencyKey: crypto.randomUUID(),
      });
      notify.success({ title: 'Payment submitted', message: 'The charge payment is waiting for a different user to approve it.' });
      await load();
    } catch (cause: unknown) {
      notify.error({ title: 'Payment not submitted', message: isApiError(cause) ? cause.message : 'The charge payment could not be submitted.' });
    }
  }

  function openLoanChargeWorkflow(action: 'waive' | 'reverse' | 'waiver-reject', charge: LoanCharge) {
    setChargeWorkflowAction(action);
    setChargeWorkflowTarget(charge);
    setChargeWorkflowReason('');
    setChargeWorkflowError(null);
  }

  async function submitLoanChargeWorkflow() {
    if (!loanId || !chargeWorkflowAction || !chargeWorkflowTarget || !chargeWorkflowReason.trim()) {
      setChargeWorkflowError('Enter a reason to continue.');
      return;
    }
    setChargeWorkflowSaving(true);
    setChargeWorkflowError(null);
    try {
      const actionPath = chargeWorkflowAction === 'waiver-reject' ? 'waiver-review' : chargeWorkflowAction;
      await apiSend('POST', `/api/access/loan-accounts/${encodeURIComponent(loanId)}/charges/${encodeURIComponent(chargeWorkflowTarget.id)}/${actionPath}`,
        chargeWorkflowAction === 'waiver-reject'
          ? { approve: false, reason: chargeWorkflowReason.trim() }
          : { reason: chargeWorkflowReason.trim() });
      notify.success({
        title: chargeWorkflowAction === 'waive' ? 'Waiver submitted' : chargeWorkflowAction === 'reverse' ? 'Reversal submitted' : 'Waiver rejected',
        message: chargeWorkflowAction === 'waive'
          ? 'The waiver is waiting for a different user to approve it.'
          : chargeWorkflowAction === 'reverse'
            ? 'The refund journal is waiting for a different user to approve it.'
            : 'The charge remains assessed.',
      });
      setChargeWorkflowAction(null);
      setChargeWorkflowTarget(null);
      await load();
    } catch (cause: unknown) {
      setChargeWorkflowError(isApiError(cause) ? cause.message : cause instanceof Error ? cause.message : 'The charge action could not be submitted.');
    } finally { setChargeWorkflowSaving(false); }
  }

  async function reviewLoanChargeWaiver(charge: LoanCharge, approve: boolean) {
    if (!loanId) return;
    if (!approve) {
      openLoanChargeWorkflow('waiver-reject', charge);
      return;
    }
    try {
      await apiSend('POST', `/api/access/loan-accounts/${encodeURIComponent(loanId)}/charges/${encodeURIComponent(charge.id)}/waiver-review`, {
        approve,
        reason: null,
      });
      notify.success({ title: approve ? 'Waiver approved' : 'Waiver rejected', message: approve ? 'The unpaid charge was waived.' : 'The charge remains assessed.' });
      await load();
    } catch (cause: unknown) {
      notify.error({ title: 'Waiver decision failed', message: isApiError(cause) ? cause.message : 'The waiver decision could not be saved.' });
    }
  }

  async function openStandingInstructionDialog() {
    if (!loan?.clientId) return;
    setStandingInstructionError(null);
    try {
      const query = (component: 'Principal' | 'Charges') =>
        `/api/accounting/coa-contract/eligible-ledgers?eventType=REPAYMENT&component=${encodeURIComponent(component)}`;
      const [sr, principalResponse, chargeResponse] = await Promise.all([
        fetch(`/api/access/savings-accounts?clientId=${encodeURIComponent(loan.clientId)}`, { credentials: 'include' }),
        fetch(query('Principal'), { credentials: 'include' }),
        fetch(query('Charges'), { credentials: 'include' }),
      ]);
      if (!sr.ok || !principalResponse.ok || !chargeResponse.ok)
        throw new Error('Your role cannot load borrower savings accounts or ledgers allowed by the repayment contract.');
      const [savingsRows, principalRows, chargeRows] = await Promise.all([
        sr.json(), principalResponse.json(), chargeResponse.json(),
      ]);
      const accounts = (Array.isArray(savingsRows) ? savingsRows : []).filter((row: SavingsAccountOption) => row.status?.toLowerCase() === 'active');
      const ledgers: StandingLedgerOption[] = [
        ...(Array.isArray(principalRows) ? principalRows : []).map((row: Omit<StandingLedgerOption, 'component'>) => ({ ...row, component: 'Principal' as const })),
        ...(Array.isArray(chargeRows) ? chargeRows : []).map((row: Omit<StandingLedgerOption, 'component'>) => ({ ...row, component: 'Charges' as const })),
      ];
      setStandingSavingsAccounts(accounts); setStandingLedgers(ledgers);
      setStandingInstructionForm((current) => ({
        ...current,
        sourceSavingsAccountId: accounts.some((x: SavingsAccountOption) => x.id === current.sourceSavingsAccountId) ? current.sourceSavingsAccountId : accounts[0]?.id ?? '',
        principalLedgerId: ledgers.find((x) => x.component === 'Principal' && x.id === current.principalLedgerId)?.id ?? ledgers.find((x) => x.component === 'Principal')?.id ?? '',
        chargeIncomeLedgerId: ledgers.find((x) => x.component === 'Charges' && x.id === current.chargeIncomeLedgerId)?.id ?? ledgers.find((x) => x.component === 'Charges')?.id ?? '',
      }));
      setStandingInstructionDialogOpen(true);
    } catch (e) { setStandingInstructionError(e instanceof Error ? e.message : 'Could not load standing-instruction choices.'); }
  }

  async function handleCreateStandingInstruction() {
    if (!loanId) return;
    const amount = toMinorUnits(standingInstructionForm.amountTzs), interval = Number(standingInstructionForm.interval);
    const incomeRequired = loan?.charges.some((charge) => charge.paymentMode.toLowerCase() === 'payment upon loan repayment' && charge.value > 0);
    if (amount === null || amount <= 0) { setStandingInstructionError('Enter a positive TZS amount with up to two decimal places.'); return; }
    if (!Number.isInteger(interval) || interval < 1 || interval > 365) { setStandingInstructionError('Interval must be between 1 and 365.'); return; }
    if (!standingInstructionForm.nextExecutionDate || !standingInstructionForm.sourceSavingsAccountId || !standingInstructionForm.principalLedgerId || !standingInstructionForm.consentReference.trim()) {
      setStandingInstructionError('Choose a funding account and loan ledger, and enter the due date and consent reference.'); return;
    }
    if (incomeRequired && !standingInstructionForm.chargeIncomeLedgerId) { setStandingInstructionError('Choose the mapped charge income ledger for this loan.'); return; }
    setStandingInstructionSaving(true); setStandingInstructionError(null);
    try {
      await apiSend('POST', `/api/access/loan-accounts/${encodeURIComponent(loanId)}/standing-instructions`, {
        amountMinorUnits: amount, frequency: standingInstructionForm.frequency, interval,
        nextExecutionDate: standingInstructionForm.nextExecutionDate,
        sourceSavingsAccountId: standingInstructionForm.sourceSavingsAccountId,
        consentReference: standingInstructionForm.consentReference.trim(),
        principalLedgerId: standingInstructionForm.principalLedgerId,
        chargeIncomeLedgerId: standingInstructionForm.chargeIncomeLedgerId || null,
      });
      setStandingInstructions(await apiGet<StandingInstructionRow[]>(`/api/access/loan-accounts/${encodeURIComponent(loanId)}/standing-instructions`));
      setStandingInstructionDialogOpen(false);
      setStandingInstructionForm((x) => ({ ...x, amountTzs: '', consentReference: '', nextExecutionDate: localDate() }));
      notify.success({ title: 'Standing instruction saved', message: 'Due execution submits a savings-funded repayment for maker-checker approval.' });
    } catch (e) { setStandingInstructionError(isApiError(e) ? e.message : e instanceof Error ? e.message : 'Standing instruction could not be saved.'); }
    finally { setStandingInstructionSaving(false); }
  }

  async function handleExecuteStandingInstructions() {
    if (!loanId) return;
    setStandingInstructionExecuting(true); setStandingInstructionError(null);
    try {
      const result = await apiSend<{ submitted: number }>('POST', `/api/access/loan-accounts/${encodeURIComponent(loanId)}/standing-instructions/execute`, {});
      setStandingInstructions(await apiGet<StandingInstructionRow[]>(`/api/access/loan-accounts/${encodeURIComponent(loanId)}/standing-instructions`));
      notify.success({ title: 'Standing instructions checked', message: result.submitted ? `${result.submitted} due repayment(s) submitted for maker-checker approval.` : 'No due instruction was submitted. Check due date, savings balance, saved loan terms, and ledger mappings.' });
    } catch (e) { setStandingInstructionError(isApiError(e) ? e.message : e instanceof Error ? e.message : 'Standing instructions could not be executed.'); }
    finally { setStandingInstructionExecuting(false); }
  }

  async function handleAddDisbursement() {
    if (!loanId) return;
    const principal = toMinorUnits(disbursementForm.principalTzs);
    if (!disbursementForm.expectedDisbursementDate) { setDisbursementError('Choose the expected disbursement date.'); return; }
    if (principal === null || principal <= 0) { setDisbursementError('Enter a positive TZS principal with up to two decimal places.'); return; }
    setDisbursementSaving(true); setDisbursementError(null);
    try {
      // Deliberately 'Pending': recording a tranche must never represent money
      // movement. Actual disbursement posts through the loan status transition.
      await apiSend('POST', `/api/access/loan-accounts/${encodeURIComponent(loanId)}/disbursements`, {
        expectedDisbursementDate: disbursementForm.expectedDisbursementDate,
        principalMinorUnits: principal,
        managementFeeMinorUnits: 0,
        status: 'Pending',
      });
      setDisbursementDialogOpen(false);
      setDisbursementForm({ expectedDisbursementDate: '', principalTzs: '' });
      const rows = await fetch(`/api/access/loan-accounts/${encodeURIComponent(loanId)}/disbursements`, { credentials: 'include' })
        .then((r) => (r.ok ? r.json() : []))
        .catch(() => []);
      setDisbursements(Array.isArray(rows) ? rows : []);
      notify.success({ title: 'Tranche recorded', message: 'The tranche is pending. No money has been posted yet.' });
    } catch (cause: unknown) {
      setDisbursementError(isApiError(cause) ? cause.message : cause instanceof Error ? cause.message : 'Tranche could not be recorded.');
    } finally { setDisbursementSaving(false); }
  }

  async function handleAddGuarantor() {
    const amountMinorUnits = toMinorUnits(guarantorForm.amountTzs);
    if (!loanId || !guarantorForm.guarantorClientId.trim() || amountMinorUnits === null || amountMinorUnits <= 0) {
      setGuarantorError('Enter a guarantor client ID and positive TZS amount with up to two decimal places.');
      return;
    }
    setGuarantorSaving(true); setGuarantorError(null);
    try {
      await apiSend('POST', `/api/access/loan-accounts/${encodeURIComponent(loanId)}/guarantors?guarantorClientId=${encodeURIComponent(guarantorForm.guarantorClientId.trim())}&amountMinorUnits=${amountMinorUnits}`, null);
      setGuarantorDialogOpen(false);
      setGuarantorForm({ guarantorClientId: '', amountTzs: '' });
      // refetch guarantors
      const [guarantorRows, clients] = await Promise.all([
        fetch(`/api/access/loan-accounts/${encodeURIComponent(loanId)}/guarantors`, { credentials: 'include' }).then((r) => (r.ok ? r.json() : [])).catch(() => []),
        fetch('/api/clients', { credentials: 'include' }).then((r) => (r.ok ? r.json() : [])).catch(() => []),
      ]);
      const nameById = new Map<string, string>((Array.isArray(clients) ? clients : []).map((c: ClientRow) => [String(c.id), String(c.fullName ?? '')]));
      setGuarantors((Array.isArray(guarantorRows) ? guarantorRows : []).map((row: LoanGuarantorRow) => ({ ...row, guarantorName: row.guarantorName || nameById.get(String(row.guarantorClientId)) })));
    } catch (cause: unknown) {
      setGuarantorError(isApiError(cause) ? cause.message : cause instanceof Error ? cause.message : 'Guarantor could not be added.');
    } finally { setGuarantorSaving(false); }
  }

  async function handleUploadDocument() {
    if (!loan?.loanApplicationId || !uploadFile || !uploadType.trim()) { setUploadError('Select a document type and file.'); return; }
    setUploadSaving(true); setUploadError(null);
    try {
      const form = new FormData();
      form.append('file', uploadFile);
      form.append('documentType', uploadType.trim());
      const doc = await apiSend<DocumentRow>('POST', `/api/access/loan-applications/${loan.loanApplicationId}/documents/upload`, form);
      setDocuments((rows) => [doc, ...rows]);
      setUploadDialogOpen(false); setUploadType(''); setUploadFile(null);
      notify.success({ title: 'Success', message: 'Document uploaded.' });
    } catch (cause: unknown) {
      setUploadError(cause instanceof Error ? cause.message : 'Document could not be uploaded.');
    } finally { setUploadSaving(false); }
  }

  function buildViewerItem(current: LoanDetailView): ViewerItem {
    const bool = (v: boolean) => (v ? 'Yes' : 'No');
    const sections: ViewerSection[] = [
      { heading: 'Summary', fields: [
        { label: 'Account number', value: current.accountNumber },
        { label: 'Member name', value: current.memberName },
        { label: 'Product', value: current.productName },
        { label: 'Loan officer', value: current.loanOfficerName || 'N/A' },
        { label: 'Status', value: formatEnum(current.status) },
        { label: 'Created date', value: formatDate(current.createdAt) },
        { label: 'Loan amount', value: formatAmount(current.loanAmount) },
        { label: 'Outstanding balance', value: formatAmount(current.balance) },
        { label: 'Disbursed principal', value: formatMinor(current.disbursedPrincipalMinorUnits) },
        { label: 'Repaid principal', value: formatMinor(current.repaidPrincipalMinorUnits) },
        { label: 'Overdue days', value: String(current.overdueDays ?? 0) },
        { label: 'Provisioning status', value: formatEnum(current.provisioningStatus) },
      ]},
      { heading: 'Terms', fields: [
        { label: 'Tenure', value: `${current.tenure} ${current.tenureUnit}` },
        { label: 'Minimum loan amount', value: formatAmount(current.minimumLoanAmount) },
        { label: 'Maximum loan amount', value: formatAmount(current.maximumLoanAmount) },
        { label: 'Grace period', value: String(current.gracePeriod) },
        { label: 'Interest on grace period', value: bool(current.interestOnGracePeriod) },
        { label: 'Multiplier on savings', value: String(current.multiplierOnSavings) },
        { label: 'Multiplier on shares', value: String(current.multiplierOnShares) },
      ]},
      { heading: 'Interest', fields: [
        { label: 'Interest rate', value: current.interestRatePeriod ? `${current.interestRate}% per ${current.interestRatePeriod.toLowerCase()}` : `${current.interestRate}% ${current.interestRateType}` },
        { label: 'Calculation method', value: formatEnum(current.interestRateCalculationMethod) },
        { label: 'Fixed yearly interest', value: bool(current.fixedYearlyInterest) },
        { label: 'Configure type', value: current.configureType },
        { label: 'Accrual term', value: current.accrualInterestCalculationTerm },
        { label: 'Accrue interest after maturity', value: bool(current.accrueInterestAfterMaturity) },
        { label: 'Cap on principal borrowed', value: current.capOnPrincipalBorrowed == null ? 'N/A' : String(current.capOnPrincipalBorrowed) },
      ]},
      { heading: 'Repayments', fields: [
        { label: 'Repayment strategy', value: current.repaymentStrategy },
        { label: 'Advance payment strategy', value: current.advancePaymentStrategy || 'N/A' },
        { label: 'Advance payments adjustment', value: current.advancePaymentsAdjustment },
        { label: 'Pre-closure interest calculation', value: current.preClosureInterestCalculation || 'N/A' },
        { label: 'Recalculate interest on repayment', value: bool(current.recalculateInterestOnRepayment) },
        { label: 'Recalculate interest on accrual', value: bool(current.recalculateInterestOnAccrual) },
        { label: 'Interest compounding on', value: current.interestCompoundingOn || 'N/A' },
      ]},
    ];
    if (guarantors.length > 0) sections.push({ heading: 'Guarantors', table: { columns: ['Guarantor', 'Guaranteed amount', 'Recorded'], rows: guarantors.map((g) => [g.guarantorName || g.guarantorClientId, formatMinor(g.guaranteedAmountMinorUnits), formatDate(g.createdAt)]) } });
    else sections.push({ heading: 'Guarantors', text: 'No guarantors are recorded on this loan account.' });
    sections.push({ heading: 'Guarantor and collateral policy', fields: [
      { label: 'Guarantors', value: current.guarantors },
      { label: 'Minimum guarantors', value: String(current.minimumGuarantors) },
      { label: 'Collateral type', value: current.collateralType },
      { label: 'Collateral ratio', value: String(current.collateralRatio) },
    ]});
    if (schedule.length > 0) sections.push({ heading: 'Repayment schedule', table: { columns: ['Installment', 'Due date', 'Principal due', 'Interest due', 'Principal paid', 'Interest paid', 'Remaining'], rows: schedule.map((item) => { const remaining = (item.principalDueMinorUnits - item.principalPaidMinorUnits) + (item.interestDueMinorUnits - item.interestPaidMinorUnits); return [String(item.sequence), formatDate(`${item.dueDate}T00:00:00`), formatMinor(item.principalDueMinorUnits), formatMinor(item.interestDueMinorUnits), formatMinor(item.principalPaidMinorUnits), formatMinor(item.interestPaidMinorUnits), formatMinor(remaining)]; }) } });
    if (current.charges && current.charges.length > 0) sections.push({ heading: 'Loan product charges', table: { columns: ['Payment mode', 'Charge name', 'Fee type', 'Component', 'Value'], rows: current.charges.map((c) => [c.paymentMode, c.chargeName, c.chargeFeeType, c.component, String(c.value)]) } });
    return { id: `loan-${current.id}`, type: 'record', title: current.accountNumber, subtitle: `${current.memberName} · ${current.productName}`, requires: 'loans.view', sections };
  }

  const bool = (v: boolean) => (v ? 'Yes' : 'No');

  // derived
  const clientLoans = loan ? allLoans.filter((l) => (loan.clientId && l.clientId === loan.clientId) || (!loan.clientId && l.memberName === loan.memberName)) : [];
  const totalLoans = clientLoans.length;
  const outstandingLoans = clientLoans.filter((l) => (l.balance ?? 0) > 0).length;
  const badStandingLoans = clientLoans.filter((l) => (l.overdueDays ?? 0) > 0).length;
  const loanApplicationsCount = clientLoans.length;

  const repaymentRows = transactions.filter((t) => (t.loanOperation || '').toUpperCase().includes('REPAY') || t.type.toUpperCase().includes('REPAY'));

  const money2 = (minorUnits: number) => `TZS ${(minorUnits / 100).toLocaleString('en-TZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  if (forbidden) return <ForbiddenState message="Your role cannot view loans." />;
  if (error) return <ErrorState message={error} onRetry={() => void load()} />;
  if (loading) return <LoadingState label="Loading loan details…" />;
  if (!loan) return <EmptyState title="No loan." description="Loan not found." />;

  const memberNumber = client?.memberNo || application?.memberNo || 'N/A';
  const branchName = client?.branchName || application?.branchName || (loan.branchId ? loan.branchId.slice(0, 8) : 'N/A');
  const memberInitials = loan.memberName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'LN';

  const isOpenLoan = ['ACTIVE', 'DISBURSED', 'DELINQUENT'].includes(loan.status);
  const statusPillTone = ['ACTIVE', 'DISBURSED', 'APPROVED'].includes(loan.status)
    ? 'is-active'
    : ['NEW', 'PENDING'].includes(loan.status)
      ? 'is-new'
      : ['DELINQUENT', 'REJECTED', 'WRITTEN_OFF'].includes(loan.status)
        ? 'is-delinquent'
        : loan.status === 'CLOSED'
          ? 'is-closed'
          : 'is-neutral';

  const principalTotalMinor = loan.disbursedPrincipalMinorUnits > 0 ? loan.disbursedPrincipalMinorUnits : Math.round(loan.loanAmount * 100);
  const principalPaidMinor = loan.repaidPrincipalMinorUnits ?? 0;
  const principalOutstandingMinor = Math.max(0, principalTotalMinor - principalPaidMinor);
  const interestTotalMinor = schedule.length > 0
    ? schedule.reduce((sum, item) => sum + item.interestDueMinorUnits, 0)
    : (loan.accruedInterestMinorUnits ?? 0);
  const interestPaidMinor = schedule.reduce((sum, item) => sum + item.interestPaidMinorUnits, 0);
  const interestOutstandingMinor = Math.max(0, interestTotalMinor - interestPaidMinor);
  const chargeAmountMinor = (charge: LoanCharge) =>
    charge.chargeFeeType === 'Percentage'
      ? Math.round(loan.loanAmount * 100 * charge.value / 100)
      : Math.round(charge.value * 100);
  const chargesTotalMinor = (loan.charges ?? []).reduce((sum, c) => sum + chargeAmountMinor(c), 0) || schedule.reduce((sum, item) => sum + item.chargesDueMinorUnits, 0);
  const chargesWaivedMinor = (loan.charges ?? [])
    .filter((c) => (c.status ?? '').toUpperCase() === 'WAIVED')
    .reduce((sum, c) => sum + chargeAmountMinor(c), 0);
  const chargesPaidMinor = (loan.charges ?? []).reduce((sum, c) => sum + Math.round((c.amountPaid ?? 0) * 100), 0) || schedule.reduce((sum, item) => sum + item.chargesPaidMinorUnits, 0);
  const chargesOutstandingMinor = Math.max(0, chargesTotalMinor - chargesWaivedMinor - chargesPaidMinor);

  return (
    <>
      <section className="loan-detail-page" aria-labelledby="loan-detail-title">
        <div className="loan-detail-page-body">
          <section className="loan-detail-record-header" aria-label="Loan overview">
            <div className="loan-detail-record-avatar" aria-hidden="true">{memberInitials}</div>
            <div className="loan-detail-record-member">
              <h2 id="loan-detail-title">{loan.memberName}</h2>
              <span>Member ID: {memberNumber}</span>
            </div>
            <div className="loan-detail-record-facts">
              <div><span>Account number</span><strong>{loan.accountNumber}</strong></div>
              <div><span>Product</span><strong>{loan.productName}</strong></div>
              <div><span>Status</span><strong><span className={`loan-status-pill ${statusPillTone}`}>{formatEnum(loan.status)}</span></strong></div>
              <div><span>Loan officer</span><strong>{loan.loanOfficerName}</strong></div>
            </div>
            <button type="button" className="client-preview-close loan-detail-record-close" onClick={close} aria-label="Back to loans" title="Back to loans">&times;</button>
          </section>
          <PageTabs
            className="client-detail-tabs loan-detail-tabs"
            ariaLabel="Loan sections"
            options={TABS.map((label, index) => ({ value: String(index), label }))}
            value={String(activeTab)}
            onChange={(next) => setActiveTab(Number(next))}
          />
          <div className="loan-detail-actionbar">
            {can('loans.edit') && loan.status === 'NEW' && <ActionButton type="button" icon={<Check size={14} />} className="button-secondary loan-detail-outline-btn" onClick={() => { void handleStatusTransition('APPROVED'); }}>Approve</ActionButton>}
            {can('loans.edit') && loan.status === 'NEW' && <ActionButton type="button" icon={<X size={14} />} className="button-secondary loan-detail-outline-btn" onClick={() => { void handleStatusTransition('REJECTED'); }}>Reject</ActionButton>}
            {can('transactions.create') && ['NEW', 'APPROVED'].includes(loan.status) && loan.disbursedPrincipalMinorUnits === 0 && !disbursementPending && <ActionButton type="button" icon={<Banknote size={14} />} className="button-secondary loan-detail-outline-btn" onClick={() => setLoanTransactionType('Disburse Loan')}>Disburse loan</ActionButton>}
            {can('transactions.create') && isOpenLoan && <ActionButton type="button" icon={<CircleDollarSign size={14} />} className="button-secondary loan-detail-outline-btn" onClick={() => setLoanTransactionType('Loan Repayment')}>Record repayment</ActionButton>}
            {can('loans.edit') && isOpenLoan && <ActionButton type="button" icon={<CalendarClock size={14} />} className="button-secondary loan-detail-outline-btn" onClick={() => { close(); navigate('/account/restructuring'); }}>Reschedule loan</ActionButton>}
            {can('loans.edit') && isOpenLoan && <ActionButton type="button" icon={<Ban size={14} />} className="button-secondary loan-detail-outline-btn" onClick={() => { close(); navigate('/account/write-off'); }}>Write off</ActionButton>}
            {can('loans.edit') && isOpenLoan && <ActionButton type="button" icon={<CheckCircle2 size={14} />} className="button-secondary loan-detail-outline-btn" onClick={() => { close(); navigate('/account/early-settlement'); }}>Close loan</ActionButton>}
            {can('loans.view') && isOpenLoan && <ActionButton type="button" icon={<AlertTriangle size={14} />} className="button-secondary loan-detail-outline-btn" onClick={() => { close(); navigate('/account/arrears'); }}>Delinquent</ActionButton>}
            {can('loans.edit') && <ActionButton type="button" icon={<Pencil size={14} />} className="button-secondary loan-detail-outline-btn" onClick={() => { close(); navigate(`/account/loan/edit/${loan.id}`); }}>Edit</ActionButton>}
            <ActionButton type="button" icon={<Printer size={14} />} className="button-secondary loan-detail-outline-btn" onClick={() => setViewerItems([buildViewerItem(loan)])}>Print</ActionButton>
          </div>

          {/* Summary */}
          {activeTab === 0 && (
            <div style={{ marginTop: 'var(--space-3)' }}>
              <div className="loan-popup-two-col loan-popup-overview-grid">
                <div className="client-detail-section">
                  <h3>Loan details</h3>
                  <LoanDetailFacts items={[
                    { label: 'Client/Member name', value: loan.memberName },
                    { label: 'Member ID', value: memberNumber },
                    { label: 'Account number', value: loan.accountNumber },
                    { label: 'Status', value: formatEnum(loan.status) },
                    { label: 'Application date', value: formatDate(application?.createdDate || loan.createdAt) },
                    { label: 'Created date', value: formatDate(loan.createdAt) },
                    { label: 'Instalment start date', value: formatDate(loan.installmentStartDate || application?.installmentStartDate) },
                    { label: 'Branch', value: branchName },
                    { label: 'Loan amount', value: formatAmount(loan.loanAmount) },
                    { label: 'Nominal interest rate', value: <>{loan.interestRate}% {loan.interestRateType}{loan.interestRatePeriod ? ` per ${loan.interestRatePeriod}` : ''}</> },
                    { label: 'Tenure', value: `${loan.tenure} ${loan.tenureUnit}` },
                    { label: 'Loan type', value: loan.productName },
                    { label: 'Loan officer', value: loan.loanOfficerName },
                    { label: 'Economic sector', value: application?.economicSector || 'N/A' },
                    { label: 'Sub-economic sector', value: application?.subEconomicSector || 'N/A' },
                    { label: 'Sub-sub-economic sector', value: application?.subSubEconomicSector || 'N/A' },
                  ]} />
                </div>
                <div>
                  <div className="client-detail-section" style={{ marginBottom: 'var(--space-3)' }}>
                    <h3>Loan statistics</h3>
                    <ul className="loan-stats-list">
                      <li><span>Loan applications</span><span className="loan-stat-pill">{loanApplicationsCount}</span></li>
                      <li><span>Total loans</span><span className="loan-stat-pill">{totalLoans}</span></li>
                      <li><span>Outstanding loans</span><span className="loan-stat-pill">{outstandingLoans}</span></li>
                      <li><span>Bad standing loans</span><span className="loan-stat-pill">{badStandingLoans}</span></li>
                    </ul>
                  </div>
                  <div className="client-detail-section" style={{ marginBottom: 'var(--space-3)' }}>
                    <h3>Additional loan information</h3>
                    <LoanDetailFacts items={[
                      { label: 'Purpose', value: application?.purpose || 'N/A' },
                      { label: 'Debt capacity', value: application?.debtCapacity != null ? formatAmount(application.debtCapacity) : 'N/A' },
                      { label: 'Description', value: application?.description || 'N/A' },
                      { label: 'Provisioning status', value: formatEnum(loan.provisioningStatus) },
                      { label: 'Product policy version', value: loan.productName },
                    ]} />
                  </div>
                  <div className="client-detail-section" style={{ marginBottom: 'var(--space-3)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--space-2)' }}>
                      <h3>Disbursement details</h3>
                      {can('loans.edit') && loan.enableMultipleDisbursements && ['NEW', 'APPROVED', 'ACTIVE', 'DELINQUENT'].includes(loan.status) && (
                        <ActionButton type="button" icon={<Plus size={14} />} className="button-secondary"
                          onClick={() => { setDisbursementError(null); setDisbursementForm({ expectedDisbursementDate: '', principalTzs: '' }); setDisbursementDialogOpen(true); }}>
                          Plan tranche
                        </ActionButton>
                      )}
                    </div>
                    <LoanDetailFacts columns={2} items={[
                      { label: 'Destination type', value: application?.paymentDestination || 'N/A' },
                      { label: 'Destination account', value: application?.bankAccountNumber || application?.mnoWalletNumber || 'N/A' },
                      { label: 'Bank name', value: application?.bankName || 'N/A' },
                      { label: 'MNO provider', value: application?.mnoProvider || 'N/A' },
                    ]} />
                     {disbursements.length > 0 && (
                       <div className='loan-applications-table-wrap' style={{ marginTop: 'var(--space-2)' }}>
                         <table className='loan-applications-table'>
                           <thead><tr><th scope='col'>Expected date</th><th scope='col'>Actual date</th><th scope='col'>Principal</th><th scope='col'>Status</th></tr></thead>
                           <tbody>
                             {disbursements.map((d) => (
                               <tr key={d.id}>
                                 <td>{formatDate(d.expectedDisbursementDate)}</td>
                                 <td>{d.actualDisbursementDate ? formatDate(d.actualDisbursementDate) : 'N/A'}</td>
                                 <td>{money2(d.principalMinorUnits)}</td>
                                 <td>{d.status || 'Pending'}</td>
                               </tr>
                             ))}
                           </tbody>
                         </table>
                       </div>
                     )}
                     <p className='loan-detail-hint'>A planned tranche does not move money. Every disbursement must be submitted as a balanced maker-checker transaction; additional tranche posting also requires an approved schedule revision.</p>
                  </div>
                  <div className="client-detail-section">
                     <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 'var(--space-2)' }}>
                       <h3>Standing instructions</h3>
                       {can('loans.edit') && can('transactions.create') && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-1)' }}>
                         <ActionButton type='button' icon={<Plus size={14} />} className='button-secondary loan-detail-outline-btn' onClick={() => { void openStandingInstructionDialog(); }}>Add instruction</ActionButton>
                         <ActionButton type='button' icon={<Save size={14} />} className='button-primary' disabled={standingInstructionExecuting} onClick={() => { void handleExecuteStandingInstructions(); }}>{standingInstructionExecuting ? 'Checking...' : 'Run due'}</ActionButton>
                       </div>}
                     </div>
                     {standingInstructions.length === 0 ? (
                       <p className='loan-detail-empty'>No standing instructions are recorded.</p>
                     ) : (
                       <div className='loan-applications-table-wrap'>
                         <table className='loan-applications-table'>
                           <thead><tr><th scope='col'>Amount</th><th scope='col'>Frequency</th><th scope='col'>Next execution</th><th scope='col'>Source savings</th><th scope='col'>Consent reference</th><th scope='col'>Status</th></tr></thead>
                           <tbody>
                             {standingInstructions.map((si) => (
                               <tr key={si.id}>
                                 <td>{money(si.amountMinorUnits)}</td>
                                 <td>{si.interval > 1 ? `Every ${si.interval} ` : ''}{si.frequency}</td>
                                 <td>{formatDate(si.nextExecutionDate)}</td>
                                 <td>{si.sourceAccount || 'N/A'}</td>
                                 <td>{si.consentReference || 'N/A'}</td>
                                 <td>{si.status || 'Active'}</td>
                               </tr>
                             ))}
                           </tbody>
                         </table>
                       </div>
                     )}
                   <div className='client-detail-section' style={{ marginTop: 'var(--space-3)' }}>
                     <h3>Loan officer history</h3>
                     {officerHistory.length === 0 ? (
                       <p className='loan-detail-empty'>No officer changes recorded.</p>
                     ) : (
                       <div className='loan-applications-table-wrap'>
                         <table className='loan-applications-table'>
                           <thead><tr><th scope='col'>Officer</th><th scope='col'>Start date</th><th scope='col'>End date</th></tr></thead>
                           <tbody>
                             {officerHistory.map((o) => (
                               <tr key={o.id}>
                                 <td>{o.loanOfficerName || 'N/A'}</td>
                                 <td>{formatDate(o.startDate)}</td>
                                 <td>{o.endDate ? formatDate(o.endDate) : 'Current'}</td>
                               </tr>
                             ))}
                           </tbody>
                         </table>
                       </div>
                     )}
                   </div>
                </div>
              </div>
             </div>
              <div className="client-detail-section loan-balance-summary-full" style={{ marginTop: 'var(--space-3)' }}>
                <h3>Balance summary</h3>
                <div className="loan-balance-table-wrap">
                  <table className="loan-balance-table">
                    <thead>
                      <tr>
                        <th scope="col">Category</th>
                        <th scope="col" className="loan-money-cell">Principal (TZS)</th>
                        <th scope="col" className="loan-money-cell">Interest (TZS)</th>
                        <th scope="col" className="loan-money-cell">Charges (TZS)</th>
                        <th scope="col" className="loan-money-cell">Total (TZS)</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="is-emphasis">
                        <td>Total</td>
                        <td className="loan-money-cell">{money(principalTotalMinor)}</td>
                        <td className="loan-money-cell">{money(interestTotalMinor)}</td>
                        <td className="loan-money-cell">{money(chargesTotalMinor)}</td>
                        <td className="loan-money-cell">{money(principalTotalMinor + interestTotalMinor + chargesTotalMinor)}</td>
                      </tr>
                      <tr>
                        <td>Waived Off</td>
                        <td className="loan-money-cell">0.00</td>
                        <td className="loan-money-cell">0.00</td>
                        <td className="loan-money-cell">{money(chargesWaivedMinor)}</td>
                        <td className="loan-money-cell">{money(chargesWaivedMinor)}</td>
                      </tr>
                      <tr>
                        <td>Paid</td>
                        <td className="loan-money-cell">{money(principalPaidMinor)}</td>
                        <td className="loan-money-cell">{money(interestPaidMinor)}</td>
                        <td className="loan-money-cell">{money(chargesPaidMinor)}</td>
                        <td className="loan-money-cell">{money(principalPaidMinor + interestPaidMinor + chargesPaidMinor)}</td>
                      </tr>
                      <tr className="is-emphasis">
                        <td>Outstanding</td>
                        <td className="loan-money-cell">{money(principalOutstandingMinor)}</td>
                        <td className="loan-money-cell">{money(interestOutstandingMinor)}</td>
                        <td className="loan-money-cell">{money(chargesOutstandingMinor)}</td>
                        <td className="loan-money-cell">{money(principalOutstandingMinor + interestOutstandingMinor + chargesOutstandingMinor)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="loan-popup-two-col" style={{ marginTop: 'var(--space-3)' }}>
                <div className="client-detail-section">
                  <h3>Loan terms</h3>
                  <LoanDetailFacts columns={2} items={[
                    { label: 'Minimum loan amount', value: loan.minimumLoanAmount?.toLocaleString() ?? 'N/A' },
                    { label: 'Maximum loan amount', value: loan.maximumLoanAmount?.toLocaleString() ?? 'N/A' },
                    { label: 'Tenure period', value: `${loan.tenure} ${loan.tenureUnit}` },
                    { label: 'Grace period', value: loan.gracePeriod },
                    { label: 'Interest on grace period', value: bool(loan.interestOnGracePeriod) },
                    { label: 'Multiplier on savings', value: loan.multiplierOnSavings },
                    { label: 'Multiplier on shares', value: loan.multiplierOnShares },
                  ]} />
                </div>
                <div className="client-detail-section">
                  <h3>Product policy details</h3>
                  <LoanDetailFacts columns={2} items={[
                    { label: 'Interest rate', value: <>{loan.interestRate}% {loan.interestRateType}{loan.interestRatePeriod ? ` per ${loan.interestRatePeriod}` : ''}</> },
                    { label: 'Interest calculation method', value: loan.interestRateCalculationMethod },
                    { label: 'Fixed yearly interest', value: bool(loan.fixedYearlyInterest) },
                    { label: 'Configure type', value: loan.configureType },
                    { label: 'Accrual term', value: loan.accrualInterestCalculationTerm },
                    { label: 'Accrue interest after maturity', value: bool(loan.accrueInterestAfterMaturity) },
                    { label: 'Cap on principal borrowed', value: loan.capOnPrincipalBorrowed ?? 'N/A' },
                    { label: 'Repayment strategy', value: loan.repaymentStrategy },
                    { label: 'Guarantors', value: loan.guarantors },
                    { label: 'Minimum guarantors', value: loan.minimumGuarantors },
                    { label: 'Collateral type', value: loan.collateralType },
                    { label: 'Collateral ratio', value: loan.collateralRatio },
                  ]} />
                </div>
              </div>
            </div>
          )}

          {/* Transactions */}
          {activeTab === 1 && (
            <div style={{ marginTop: 'var(--space-3)' }}>
              {transactions.length === 0 ? <EmptyState title="No loan transactions yet" description="Posted disbursements and repayments will appear here." /> : (
                <div className="loan-applications-table-wrap">
                  <table className="loan-applications-table">
                    <thead><tr><th scope="col">#</th><th scope="col">Date</th><th scope="col">Transaction ID</th><th scope="col">External ID</th><th scope="col">Reference number</th><th scope="col">Description</th><th scope="col">Debit (TZS)</th><th scope="col">Credit (TZS)</th><th scope="col">Balance (TZS)</th></tr></thead>
                    <tbody>
                      {(() => {
                        let balance = 0;
                        return transactions.map((t, i) => {
                          const isRepayment = (t.loanOperation || '').toUpperCase().includes('REPAY') || t.type.toUpperCase().includes('REPAY');
                          const debit = isRepayment ? 0 : t.amountMinorUnits;
                          const credit = isRepayment ? t.amountMinorUnits : 0;
                          balance += debit - credit;
                          return (
                            <tr key={t.id}>
                              <td>{i + 1}</td>
                              <td>{formatDate(t.valueDate)}</td>
                              <td>{t.number}</td>
                              <td>{t.sourceReference || 'N/A'}</td>
                              <td>{t.reference || 'N/A'}</td>
                              <td>{t.narration || t.type}</td>
                              <td>{money2(debit)}</td>
                              <td>{money2(credit)}</td>
                              <td>{money2(balance)}</td>
                            </tr>
                          );
                        });
                      })()}
                    </tbody>
                    <tfoot>
                      <tr>
                        <td colSpan={6} style={{ fontWeight: 700 }}>Total</td>
                        <td style={{ fontWeight: 700 }}>{money2(transactions.reduce((s, t) => { const isRepayment = (t.loanOperation || '').toUpperCase().includes('REPAY') || t.type.toUpperCase().includes('REPAY'); return s + (isRepayment ? 0 : t.amountMinorUnits); }, 0))}</td>
                        <td style={{ fontWeight: 700 }}>{money2(transactions.reduce((s, t) => { const isRepayment = (t.loanOperation || '').toUpperCase().includes('REPAY') || t.type.toUpperCase().includes('REPAY'); return s + (isRepayment ? t.amountMinorUnits : 0); }, 0))}</td>
                        <td />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Schedule */}
          {activeTab === 2 && (
            <section className="loan-schedule-panel" aria-labelledby="loan-schedule-title">
              <div className="loan-schedule-heading">
                <h3 id="loan-schedule-title">Loan Repayment Schedule</h3>
                <div className="loan-schedule-toolbar">
                  <PopupSelect ariaLabel="Schedule status" label="Status" value={scheduleStatusFilter}
                    options={[{ value: 'ALL', label: 'All' }, { value: 'PENDING', label: 'Pending' }, { value: 'PAID', label: 'Paid' }]}
                    onChange={setScheduleStatusFilter} floatingMenu />
                  {scheduleRevisions.length > 0 && <PopupSelect ariaLabel="Schedule version" value={selectedRevisionId}
                    options={[{ value: '', label: 'Current schedule' }, ...scheduleRevisions.map((revision) => ({
                      value: revision.id, label: `Revision ${revision.revisionNumber}`,
                    }))]} onChange={setSelectedRevisionId} floatingMenu />}
                  <ActionButton type="button" icon={<Download size={15} />} className="button-secondary loan-detail-outline-btn" disabled={displayedSchedule.length === 0}
                    onClick={() => downloadCsv('loan-repayment-schedule.csv',
                      ['#', 'Status', 'Due date', 'Payment date', 'Principal due (TZS)', 'Interest due (TZS)', 'Charges due (TZS)', 'Penalties due (TZS)', 'Total due (TZS)', 'Principal paid (TZS)', 'Interest paid (TZS)', 'Charges paid (TZS)', 'Penalties paid (TZS)', 'Remaining (TZS)'],
                      displayedSchedule.map((item) => {
                        const totalDue = item.principalDueMinorUnits + item.interestDueMinorUnits + item.chargesDueMinorUnits + item.penaltiesDueMinorUnits;
                        const totalPaid = item.principalPaidMinorUnits + item.interestPaidMinorUnits + item.chargesPaidMinorUnits + item.penaltiesPaidMinorUnits;
                        return [item.sequence, scheduleRowStatus(item), formatDate(`${item.dueDate}T00:00:00`), '—',
                          money(item.principalDueMinorUnits), money(item.interestDueMinorUnits), money(item.chargesDueMinorUnits), money(item.penaltiesDueMinorUnits), money(totalDue),
                          money(item.principalPaidMinorUnits), money(item.interestPaidMinorUnits), money(item.chargesPaidMinorUnits), money(item.penaltiesPaidMinorUnits), money(totalDue - totalPaid)];
                      }))}>
                    Download
                  </ActionButton>
                  <ActionButton type="button" icon={<Save size={15} />} className="button-secondary loan-detail-outline-btn" disabled={revisionSaving} onClick={() => {
                  setRevisionSaving(true);
                   void apiSend('POST', `/api/access/loan-accounts/${loan.id}/schedule/revisions`, { reason: 'Manual snapshot' })
                     .then(() => fetch(`/api/access/loan-accounts/${loan.id}/schedule/revisions`, { credentials: 'include' }))
                    .then((r) => (r.ok ? r.json() : []))
                    .then((d) => { if (Array.isArray(d)) setScheduleRevisions(d); })
                    .catch(() => {})
                    .finally(() => setRevisionSaving(false));
                  }}>{revisionSaving ? 'Saving...' : 'Save revision'}</ActionButton>
                </div>
              </div>
              {selectedRevisionId && (!selectedRevision || !revisionSchedule) ? <p role="alert">Could not load this schedule revision.</p>
                : !selectedRevisionId && scheduleLoading ? <p role="status">Loading repayment schedule…</p>
                : !selectedRevisionId && scheduleError ? <p role="alert">{scheduleError}</p>
                : displayedSchedule.length === 0 ? <EmptyState title={selectedRevisionId ? 'No installments in this revision' : 'No repayment schedule yet'} description={selectedRevisionId ? undefined : 'The schedule will appear after the loan is disbursed.'} /> : filteredSchedule.length === 0 ? <EmptyState title="No installments match this status" /> : (
                <div className="loan-applications-table-wrap">
                  <table className="loan-applications-table">
                    <thead><tr><th scope="col">#</th><th scope="col">Status</th><th scope="col">Due date</th><th scope="col">Payment date</th><th scope="col">Principal due (TZS)</th><th scope="col">Interest due (TZS)</th><th scope="col">Charges due (TZS)</th><th scope="col">Penalties due (TZS)</th><th scope="col">Total due (TZS)</th><th scope="col">Principal paid (TZS)</th><th scope="col">Interest paid (TZS)</th><th scope="col">Charges paid (TZS)</th><th scope="col">Penalties paid (TZS)</th><th scope="col">Remaining (TZS)</th></tr></thead>
                    <tbody>
                      {visibleSchedule.map((item) => {
                        const totalDue = item.principalDueMinorUnits + item.interestDueMinorUnits + item.chargesDueMinorUnits + item.penaltiesDueMinorUnits;
                        const totalPaid = item.principalPaidMinorUnits + item.interestPaidMinorUnits + item.chargesPaidMinorUnits + item.penaltiesPaidMinorUnits;
                        return (
                          <tr key={item.id}>
                            <td>{item.sequence}</td>
                            <td><span className={`loan-status-pill ${scheduleRowStatus(item) === 'Paid' ? 'is-paid' : 'is-upcoming'}`}>{scheduleRowStatus(item)}</span></td>
                            <td>{formatDate(`${item.dueDate}T00:00:00`)}</td>
                            <td>—</td>
                            <td>{money(item.principalDueMinorUnits)}</td>
                            <td>{money(item.interestDueMinorUnits)}</td>
                            <td>{money(item.chargesDueMinorUnits)}</td>
                            <td>{money(item.penaltiesDueMinorUnits)}</td>
                            <td>{money(totalDue)}</td>
                            <td>{money(item.principalPaidMinorUnits)}</td>
                            <td>{money(item.interestPaidMinorUnits)}</td>
                            <td>{money(item.chargesPaidMinorUnits)}</td>
                            <td>{money(item.penaltiesPaidMinorUnits)}</td>
                            <td>{money(totalDue - totalPaid)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot><tr>
                      <td colSpan={4}>Total</td>
                      <td>{money(scheduleTotals.principalDue)}</td>
                      <td>{money(scheduleTotals.interestDue)}</td>
                      <td>{money(scheduleTotals.chargesDue)}</td>
                      <td>{money(scheduleTotals.penaltiesDue)}</td>
                      <td>{money(scheduleTotalDue)}</td>
                      <td>{money(scheduleTotals.principalPaid)}</td>
                      <td>{money(scheduleTotals.interestPaid)}</td>
                      <td>{money(scheduleTotals.chargesPaid)}</td>
                      <td>{money(scheduleTotals.penaltiesPaid)}</td>
                      <td>{money(scheduleTotalDue - scheduleTotalPaid)}</td>
                    </tr></tfoot>
                  </table>
                  {schedulePagination}
                </div>
              )}
            </section>
          )}

          {/* Repayments */}
          {activeTab === 3 && (
            <section className="loan-repayments-panel" aria-labelledby="loan-repayments-title">
              <h3 id="loan-repayments-title">Loan Repayments</h3>
              <div className="loan-applications-table-wrap loan-repayments-table-wrap">
                <table className="loan-applications-table">
                  <thead><tr><th scope="col">Date</th><th scope="col">Total (TZS)</th><th scope="col">Loan amount (TZS)</th><th scope="col">Interest amount (TZS)</th><th scope="col">Charges (TZS)</th><th scope="col">Over Paid (TZS)</th></tr></thead>
                  <tbody>
                    {repaymentRows.length === 0 ? (
                      <tr><td colSpan={6}><EmptyState title="No data available" /></td></tr>
                    ) : repaymentRows.map((t) => {
                      const total = t.amountMinorUnits;
                      const loanAmt = t.loanPrincipalMinorUnits;
                      const interest = t.loanInterestMinorUnits;
                      const charges = t.loanChargesMinorUnits;
                      const overPaid = total - (loanAmt + interest + charges + t.loanPenaltiesMinorUnits);
                      return (
                        <tr key={t.id}>
                          <td>{formatDate(t.valueDate)}</td>
                          <td>{money2(total)}</td>
                          <td>{money2(loanAmt)}</td>
                          <td>{money2(interest)}</td>
                          <td>{money2(charges)}</td>
                          <td>{money2(Math.max(overPaid, 0))}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td>Total</td>
                      <td>{money2(repaymentRows.reduce((sum, t) => sum + t.amountMinorUnits, 0))}</td>
                      <td>{money2(repaymentRows.reduce((sum, t) => sum + t.loanPrincipalMinorUnits, 0))}</td>
                      <td>{money2(repaymentRows.reduce((sum, t) => sum + t.loanInterestMinorUnits, 0))}</td>
                      <td>{money2(repaymentRows.reduce((sum, t) => sum + t.loanChargesMinorUnits, 0))}</td>
                      <td>{money2(repaymentRows.reduce((sum, t) => {
                        const over = t.amountMinorUnits - (t.loanPrincipalMinorUnits + t.loanInterestMinorUnits + t.loanChargesMinorUnits + t.loanPenaltiesMinorUnits);
                        return sum + Math.max(over, 0);
                      }, 0))}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </section>
          )}
          {/* Charges */}
          {activeTab === 4 && (
            <section className="loan-repayments-panel" aria-labelledby="loan-charges-title">
              <div className="loan-detail-section-heading">
                <h3 id="loan-charges-title">Loan charges</h3>
                <ActionButton type="button" icon={<Plus size={14} />} className="button-secondary loan-detail-outline-btn" onClick={() => { setChargeError(null); setChargeDialogOpen(true); }}>Add charge</ActionButton>
              </div>
              <div className="loan-applications-table-wrap">
                <table className="loan-applications-table">
                  <thead><tr><th scope="col">Charge name</th><th scope="col">Payment mode</th><th scope="col">Amount (TZS)</th><th scope="col">Amount paid (TZS)</th><th scope="col">Due date</th><th scope="col">Status</th><th scope="col">Action</th></tr></thead>
                  <tbody>
                    {!loan.charges || loan.charges.length === 0 ? (
                      <tr><td colSpan={7}><EmptyState title="No charges recorded" description="Charges applied to this loan will appear here." /></td></tr>
                    ) : visibleCharges.map((c) => (
                      <tr key={c.id}>
                        <td>{c.chargeName}</td>
                        <td>{c.paymentMode}</td>
                        <td>{c.chargeFeeType === 'Percentage'
                          ? `${c.value}% (${money2(Math.round(loan.loanAmount * 100 * c.value / 100))})`
                          : money2(Math.round(c.value * 100))}</td>
                        <td>{c.amountPaid ? money2(Math.round(c.amountPaid * 100)) : 'N/A'}</td>
                        <td>{c.dueDate ? formatDate(c.dueDate) : 'N/A'}</td>
                        <td>{loanChargeStatusLabel(c.status)}</td>
                        <td>
                          {c.status === 'ASSESSED' && can('loans.edit') && (
                            <>
                              {c.paymentMode.toLowerCase() !== 'payment upon loan repayment' && (
                                <button type='button' onClick={() => { void payLoanCharge(c); }}>Pay</button>
                              )}
                              <button type='button' onClick={() => openLoanChargeWorkflow('waive', c)}>Request waiver</button>
                            </>
                          )}
                          {c.status === 'PAID' && can('loans.edit') && (
                            <button type='button' onClick={() => openLoanChargeWorkflow('reverse', c)}>Request reversal</button>
                          )}
                          {c.status === 'WAIVER_PENDING' && can('loans.approve') && c.waiverMakerUserId !== user?.id && (
                            <>
                              <button type='button' onClick={() => { void reviewLoanChargeWaiver(c, true); }}>Approve waiver</button>
                              <button type='button' onClick={() => { void reviewLoanChargeWaiver(c, false); }}>Reject waiver</button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {chargesPagination}
              </div>
            </section>
          )}

          {/* Guarantors */}
          {activeTab === 5 && (
            <div style={{ marginTop: 'var(--space-3)' }}>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 'var(--space-2)' }}>
                <ActionButton type="button" icon={<Plus size={14} />} className="button-secondary loan-detail-outline-btn" onClick={() => { setGuarantorError(null); setGuarantorDialogOpen(true); }}>Add guarantor</ActionButton>
              </div>
              {guarantors.length === 0 ? <EmptyState title="No guarantors recorded" description="Add a guarantor to show their details here." /> : (
                <div className="loan-applications-table-wrap">
                  <table className="loan-applications-table">
                    <thead><tr><th scope="col">Member name</th><th scope="col">Member ID</th><th scope="col">Guarantor type</th><th scope="col">Blocked funds</th><th scope="col">Action</th></tr></thead>
                    <tbody>
                      {guarantors.map((g) => (
                        <tr key={g.id}>
                          <td>{g.guarantorName || g.guarantorClientId}</td>
                          <td>{g.guarantorClientId}</td>
                          <td>Guarantor</td>
                          <td>{money(g.guaranteedAmountMinorUnits)}</td>
                           <td><button type='button' onClick={() => { setGuarantorAmendTarget(g.id); setGuarantorAmendAmount(String(g.guaranteedAmountMinorUnits)); setGuarantorAmendError(null); setGuarantorAmendOpen(true); }}>Amend</button> <button type='button' onClick={() => { void apiSend('DELETE', `/api/access/loan-accounts/${loan.id}/guarantors/${g.id}`, null).then(() => { fetch(`/api/access/loan-accounts/${loan.id}/guarantors`, { credentials: 'include' }).then((r) => (r.ok ? r.json() : [])).then((d) => { if (Array.isArray(d)) setGuarantors(d); }); }); }}>Release</button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
               <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 'var(--space-2)', marginTop: 'var(--space-3)' }}>
                 <ActionButton type='button' icon={<Plus size={14} />} className='button-secondary loan-detail-outline-btn' onClick={() => { setCollateralError(null); setCollateralDialogOpen(true); }}>Add collateral</ActionButton>
               </div>
               <div className='client-detail-section'>
                 <h3>Collateral</h3>
                 {collaterals.length === 0 ? <EmptyState title="No collateral recorded" description="Add collateral to show its details here." /> : (
                   <div className='loan-applications-table-wrap'>
                     <table className='loan-applications-table'>
                       <thead><tr><th scope='col'>Asset name</th><th scope='col'>Type</th><th scope='col'>Current valuation</th><th scope='col'>Block amount</th><th scope='col'>Status</th><th scope='col'>Action</th></tr></thead>
                       <tbody>
                         {collaterals.map((c) => (
                           <tr key={c.id}>
                             <td>{c.assetName}</td>
                             <td>{c.type}</td>
                             <td>{c.currentValuation.toLocaleString()}</td>
                             <td>{c.blockAmount.toLocaleString()}</td>
                             <td>{c.isReleased ? 'Released' : 'Blocked'}</td>
                             <td>
                                {!c.isReleased && <button type='button' onClick={() => { void apiSend('PUT', `/api/access/loan-accounts/${loan.id}/collaterals/${c.id}/release`, null).then(() => { fetch(`/api/access/loan-accounts/${loan.id}/collaterals`, { credentials: 'include' }).then((r) => (r.ok ? r.json() : [])).then((d) => { if (Array.isArray(d)) setCollaterals(d); }); }); }}>Release</button>}
                                <button type='button' onClick={() => { void apiSend('DELETE', `/api/access/loan-accounts/${loan.id}/collaterals/${c.id}`, null).then(() => { fetch(`/api/access/loan-accounts/${loan.id}/collaterals`, { credentials: 'include' }).then((r) => (r.ok ? r.json() : [])).then((d) => { if (Array.isArray(d)) setCollaterals(d); }); }); }}>Delete</button>
                             </td>
                           </tr>
                         ))}
                       </tbody>
                     </table>
                   </div>
                 )}
               </div>
            </div>
          )}

          {/* Documents */}
          {activeTab === 6 && (
            <div style={{ marginTop: 'var(--space-3)' }}>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 'var(--space-2)' }}>
                <ActionButton type="button" icon={<Upload size={14} />} className="button-secondary loan-detail-outline-btn" onClick={() => { setUploadError(null); setUploadDialogOpen(true); }}>Upload documents</ActionButton>
              </div>
              {documents.length === 0 ? <EmptyState title="No documents uploaded" description="Uploaded loan documents will appear here." /> : (
                <div className="loan-applications-table-wrap">
                  <table className="loan-applications-table">
                    <thead><tr><th scope="col">File</th><th scope="col">Document type</th><th scope="col">File name</th><th scope="col">Uploaded on</th><th scope="col">Actions</th></tr></thead>
                    <tbody>
                      {documents.map((d) => (
                        <tr key={d.id}>
                          <td>{d.fileName || d.documentType || 'Document'}</td>
                          <td>{d.documentType || 'N/A'}</td>
                          <td>{d.fileName || 'N/A'}</td>
                          <td>{formatDate(d.uploadedAt)}</td>
                          <td>
                            <button type="button" onClick={() => {
                              if (!loan.loanApplicationId) return;
                              const items = createLoanViewerItems(loan.loanApplicationId, [d], []);
                              if (items.length) { setViewerItems(items); }
                            }}>View</button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* History */}
          {activeTab === 7 && (
            <div style={{ marginTop: 'var(--space-3)' }}>
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 'var(--space-2)' }}>
                <ActionButton type="button" icon={<Plus size={14} />} className="button-secondary" onClick={() => { setNoticeIssuedOn(localDate()); setNoticeError(null); setNoticeDialogOpen(true); }}>Record recovery notice</ActionButton>
              </div>
              {auditEvents.length === 0 && recoveryNotices.length === 0 ? <EmptyState title="No history recorded" description="Loan events and recovery notices will appear here." /> : (
                <>
                  {recoveryNotices.length > 0 && (
                    <div className="client-detail-section" style={{ marginBottom: 'var(--space-3)' }}>
                      <h3>Recovery notices</h3>
                      <div className="loan-applications-table-wrap">
                        <table className="loan-applications-table">
                          <thead><tr><th scope="col">Issued</th><th scope="col">Method</th><th scope="col">Evidence reference</th><th scope="col">Eligible from</th><th scope="col">Status</th></tr></thead>
                          <tbody>{recoveryNotices.map((notice) => <tr key={notice.id}>
                            <td>{notice.issuedOn}</td><td>{notice.deliveryMethod}</td><td>{notice.evidenceReference}</td><td>{notice.earliestRecoveryOn}</td><td>{notice.status}</td>
                          </tr>)}</tbody>
                        </table>
                      </div>
                    </div>
                  )}
                  {auditEvents.length > 0 && (
                    <div className="loan-applications-table-wrap">
                      <table className="loan-applications-table">
                        <thead><tr><th scope="col">Date/time</th><th scope="col">Event</th><th scope="col">User</th><th scope="col">Description</th></tr></thead>
                        <tbody>
                          {auditEvents.map((e) => (
                            <tr key={e.id}>
                              <td>{e.occurredAt ? formatDateTime(e.occurredAt) : 'N/A'}</td>
                               <td>{e.action || 'N/A'}</td>
                               <td>{e.actorName || e.targetUserId || 'N/A'}</td>
                               <td>{e.outcome || e.entityType || 'N/A'}{e.entityId ? ` (${e.entityId})` : ''}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </section>

      {viewerItems && <RecordViewer items={viewerItems} onClose={() => setViewerItems(null)} />}

      {/* Recovery notice modal */}
      <DialogShell title="Record issued recovery notice" open={noticeDialogOpen} onClose={() => { if (!noticeSaving) setNoticeDialogOpen(false); }}
        footer={<>
          <ActionButton type="button" icon={<X />} className="button-secondary" disabled={noticeSaving} onClick={() => setNoticeDialogOpen(false)}>Cancel</ActionButton>
          <ActionButton type="button" icon={<Save />} className="button-primary" disabled={noticeSaving} onClick={() => { void recordRecoveryNotice(); }}>{noticeSaving ? 'Saving…' : 'Save evidence'}</ActionButton>
        </>}>
        <p>Record evidence after the written notice has actually been sent outside AIMSCAMS. The system sets the earliest recovery date 14 days after the issue date.</p>
        <label htmlFor="recovery-notice-date">Notice issue date *</label>
        <DatePicker id="recovery-notice-date" value={noticeIssuedOn} onChange={setNoticeIssuedOn} max={localDate()} />
        <label>Delivery method *
          <select value={noticeMethod} onChange={(event) => setNoticeMethod(event.target.value)}>
            <option value="LETTER">Letter</option><option value="EMAIL">Email</option><option value="SMS">SMS</option>
          </select>
        </label>
        <label>Delivery evidence reference *<input type="text" maxLength={256} value={noticeEvidenceReference} onChange={(event) => setNoticeEvidenceReference(event.target.value)} /></label>
        {noticeError && <p role="alert">{noticeError}</p>}
      </DialogShell>

      {loanTransactionType && loan && (
        <TransactionDialog
          key={loanTransactionType + loan.id}
          type={loanTransactionType}
          initialAccountId={loan.id}
          onClose={() => setLoanTransactionType(null)}
          onPosted={() => {
            setLoanTransactionType(null);
            if (loanTransactionType === 'Disburse Loan') setDisbursementPending(true);
            void load();
          }}
        />
      )}

      {/* Add collateral modal */}
      <DialogShell title='Add collateral' open={collateralDialogOpen} onClose={() => { if (!collateralSaving) setCollateralDialogOpen(false); }}
        footer={<>
          <ActionButton type='button' icon={<X />} className='button-secondary' disabled={collateralSaving} onClick={() => setCollateralDialogOpen(false)}>Cancel</ActionButton>
          <ActionButton type='button' icon={<Save />} className='button-primary' disabled={collateralSaving} onClick={() => {
            if (!loanId || !collateralForm.assetName.trim()) { setCollateralError('Enter asset name.'); return; }
            setCollateralSaving(true); setCollateralError(null);
             void apiSend('POST', `/api/access/loan-accounts/${loanId}/collaterals`, {
              assetName: collateralForm.assetName.trim(),
              type: collateralForm.type || 'Others',
              currentValuation: Number(collateralForm.currentValuation) || 0,
              blockAmount: Number(collateralForm.blockAmount) || 0,
            }).then(() => {
              setCollateralDialogOpen(false);
              setCollateralForm({ assetName: '', type: '', currentValuation: '', blockAmount: '' });
              return fetch(`/api/access/loan-accounts/${loanId}/collaterals`, { credentials: 'include' });
            }).then((r) => (r.ok ? r.json() : [])).then((d) => { if (Array.isArray(d)) setCollaterals(d); })
              .catch((e) => setCollateralError(e instanceof Error ? e.message : 'Failed'))
              .finally(() => setCollateralSaving(false));
          }}>{collateralSaving ? 'Saving...' : 'Save'}</ActionButton>
        </>}>
        <label>Asset name *<input type='text' value={collateralForm.assetName} onChange={(e) => setCollateralForm((f) => ({ ...f, assetName: e.target.value }))} /></label>
        <label>Type<input type='text' value={collateralForm.type} onChange={(e) => setCollateralForm((f) => ({ ...f, type: e.target.value }))} /></label>
        <label>Current valuation<input type='number' value={collateralForm.currentValuation} onChange={(e) => setCollateralForm((f) => ({ ...f, currentValuation: e.target.value }))} /></label>
        <label>Block amount<input type='number' value={collateralForm.blockAmount} onChange={(e) => setCollateralForm((f) => ({ ...f, blockAmount: e.target.value }))} /></label>
        {collateralError && <p role='alert'>{collateralError}</p>}
      </DialogShell>

      <DialogShell title='Add standing instruction' open={standingInstructionDialogOpen} onClose={() => { if (!standingInstructionSaving) setStandingInstructionDialogOpen(false); }}
        footer={<><ActionButton type='button' icon={<X />} className='button-secondary' disabled={standingInstructionSaving} onClick={() => setStandingInstructionDialogOpen(false)}>Cancel</ActionButton>
          <ActionButton type='button' icon={<Save />} className='button-primary' disabled={standingInstructionSaving} onClick={() => { void handleCreateStandingInstruction(); }}>{standingInstructionSaving ? 'Saving...' : 'Save instruction'}</ActionButton></>}>
        <label>Repayment amount (TZS) *<input type='number' min='0.01' step='0.01' value={standingInstructionForm.amountTzs} onChange={(e) => setStandingInstructionForm((x) => ({ ...x, amountTzs: e.target.value }))} /></label>
        <PopupSelect label="Frequency *" ariaLabel="Standing instruction frequency" value={standingInstructionForm.frequency} floatingMenu options={[{ value: 'Daily', label: 'Daily' }, { value: 'Weekly', label: 'Weekly' }, { value: 'Monthly', label: 'Monthly' }]} onChange={(value) => setStandingInstructionForm((x) => ({ ...x, frequency: value }))} />
        <label>Interval *<input type='number' min='1' max='365' step='1' value={standingInstructionForm.interval} onChange={(e) => setStandingInstructionForm((x) => ({ ...x, interval: e.target.value }))} /></label>
        <label htmlFor="standing-instruction-next-date">Next execution date *</label><DatePicker id="standing-instruction-next-date" ariaLabel="Next execution date" value={standingInstructionForm.nextExecutionDate} onChange={(value) => setStandingInstructionForm((x) => ({ ...x, nextExecutionDate: value }))} />
        <PopupSelect label="Source savings account *" ariaLabel="Source savings account" value={standingInstructionForm.sourceSavingsAccountId} floatingMenu options={standingSavingsAccounts.map((x) => ({ value: x.id, label: `${x.accountNumber} / ${x.accountName || 'Savings'} / ${money(x.balanceMinorUnits)}` }))} onChange={(value) => setStandingInstructionForm((x) => ({ ...x, sourceSavingsAccountId: value }))} />
        <PopupSelect label="Loan principal ledger *" ariaLabel="Loan principal ledger" value={standingInstructionForm.principalLedgerId} floatingMenu options={standingLedgers.filter((x) => x.component === 'Principal').map((x) => ({ value: x.id, label: `${x.code} / ${x.name}` }))} onChange={(value) => setStandingInstructionForm((x) => ({ ...x, principalLedgerId: value }))} />
        <PopupSelect label="Charge income ledger" ariaLabel="Charge income ledger" value={standingInstructionForm.chargeIncomeLedgerId} floatingMenu options={[{ value: '', label: 'Not applicable' }, ...standingLedgers.filter((x) => x.component === 'Charges').map((x) => ({ value: x.id, label: `${x.code} / ${x.name}` }))]} onChange={(value) => setStandingInstructionForm((x) => ({ ...x, chargeIncomeLedgerId: value }))} />
        <label>Consent reference *<input type='text' maxLength={256} value={standingInstructionForm.consentReference} onChange={(e) => setStandingInstructionForm((x) => ({ ...x, consentReference: e.target.value }))} /></label>
        <p className='loan-detail-hint'>Due runs create a savings-funded repayment and submit it for maker-checker approval. They do not auto-approve or post cash.</p>
        {standingInstructionError && <p role='alert'>{standingInstructionError}</p>}
      </DialogShell>

      {/* Add tranche modal */}
      <DialogShell title="Add tranche" open={disbursementDialogOpen} onClose={() => { if (!disbursementSaving) setDisbursementDialogOpen(false); }}
        footer={<>
          <ActionButton type="button" icon={<X />} className="button-secondary" disabled={disbursementSaving} onClick={() => setDisbursementDialogOpen(false)}>Cancel</ActionButton>
          <ActionButton type="button" icon={<Save />} className="button-primary" disabled={disbursementSaving} onClick={() => { void handleAddDisbursement(); }}>{disbursementSaving ? 'Saving...' : 'Save'}</ActionButton>
        </>}>
        <label htmlFor="loan-tranche-expected-date">Expected disbursement date *</label><DatePicker id="loan-tranche-expected-date" ariaLabel="Expected disbursement date" value={disbursementForm.expectedDisbursementDate} onChange={(value) => setDisbursementForm((f) => ({ ...f, expectedDisbursementDate: value }))} />
        <label>Principal (TZS) *<input type="number" min='0.01' step='0.01' value={disbursementForm.principalTzs} onChange={(e) => setDisbursementForm((f) => ({ ...f, principalTzs: e.target.value }))} /></label>
        {disbursementError && <p role="alert">{disbursementError}</p>}
      </DialogShell>

      {/* Add charge modal */}
      <DialogShell title="Add charge" open={chargeDialogOpen} onClose={() => { if (!chargeSaving) setChargeDialogOpen(false); }}
        footer={<>
          <ActionButton type="button" icon={<X />} className="button-secondary" disabled={chargeSaving} onClick={() => setChargeDialogOpen(false)}>Cancel</ActionButton>
          <ActionButton type="button" icon={<Save />} className="button-primary" disabled={chargeSaving} onClick={() => { void handleAddCharge(); }}>{chargeSaving ? 'Saving…' : 'Save'}</ActionButton>
        </>}>
        <label>Charge name *<input type="text" value={chargeForm.chargeName} onChange={(e) => setChargeForm((f) => ({ ...f, chargeName: e.target.value }))} /></label>
        <label>Payment mode
          <select value={chargeForm.paymentMode} onChange={(e) => setChargeForm((f) => ({ ...f, paymentMode: e.target.value }))}>
            <option>Payment Upon Processing And Disbursement</option>
            <option>Payment Upon Loan Repayment</option>
          </select>
        </label>
        <label>Fee type
          <select value={chargeForm.chargeFeeType} onChange={(e) => setChargeForm((f) => ({ ...f, chargeFeeType: e.target.value }))}>
            <option>Percentage</option><option>Fixed</option>
          </select>
        </label>
        <label>Component
          <select value={chargeForm.component} onChange={(e) => setChargeForm((f) => ({ ...f, component: e.target.value }))}>
            <option>Loan Amount</option><option>Interest</option>
          </select>
        </label>
        <label>Value *<input type="number" value={chargeForm.value} onChange={(e) => setChargeForm((f) => ({ ...f, value: e.target.value }))} /></label>
        {chargeError && <p role="alert">{chargeError}</p>}
      </DialogShell>

      <DialogShell
        title={chargeWorkflowAction === 'waive' ? 'Request charge waiver' : chargeWorkflowAction === 'waiver-reject' ? 'Reject charge waiver' : 'Request charge reversal'}
        open={chargeWorkflowAction !== null}
        onClose={() => { if (!chargeWorkflowSaving) { setChargeWorkflowAction(null); setChargeWorkflowTarget(null); } }}
        footer={<>
          <ActionButton type="button" icon={<X />} className="button-secondary" disabled={chargeWorkflowSaving} onClick={() => { setChargeWorkflowAction(null); setChargeWorkflowTarget(null); }}>Cancel</ActionButton>
          <ActionButton type="button" icon={<Save />} className="button-primary" disabled={chargeWorkflowSaving || !chargeWorkflowReason.trim()} onClick={() => { void submitLoanChargeWorkflow(); }}>
            {chargeWorkflowSaving ? 'Submitting...' : 'Submit for approval'}
          </ActionButton>
        </>}>
        <p>{chargeWorkflowTarget?.chargeName ?? 'Loan charge'}</p>
        <label htmlFor="loan-charge-workflow-reason">Reason *</label>
        <textarea id="loan-charge-workflow-reason" maxLength={512} value={chargeWorkflowReason}
          onChange={(event) => setChargeWorkflowReason(event.target.value)} />
        {chargeWorkflowError && <p role="alert">{chargeWorkflowError}</p>}
      </DialogShell>

      {/* Add guarantor modal */}
      <DialogShell title="Add guarantor" open={guarantorDialogOpen} onClose={() => { if (!guarantorSaving) setGuarantorDialogOpen(false); }}
        footer={<>
          <ActionButton type="button" icon={<X />} className="button-secondary" disabled={guarantorSaving} onClick={() => setGuarantorDialogOpen(false)}>Cancel</ActionButton>
          <ActionButton type="button" icon={<Save />} className="button-primary" disabled={guarantorSaving} onClick={() => { void handleAddGuarantor(); }}>{guarantorSaving ? 'Saving…' : 'Save'}</ActionButton>
        </>}>
        <label>Guarantor client ID *<input type="text" value={guarantorForm.guarantorClientId} onChange={(e) => setGuarantorForm((f) => ({ ...f, guarantorClientId: e.target.value }))} /></label>
        <label>Guaranteed amount (TZS) *<input type="number" min='0.01' step='0.01' value={guarantorForm.amountTzs} onChange={(e) => setGuarantorForm((f) => ({ ...f, amountTzs: e.target.value }))} /></label>
        {guarantorError && <p role="alert">{guarantorError}</p>}
      </DialogShell>

      {/* Upload document modal */}
      <DialogShell title="Upload document" open={uploadDialogOpen} onClose={() => { if (!uploadSaving) setUploadDialogOpen(false); }}
        footer={<>
          <ActionButton type="button" icon={<X />} className="button-secondary" disabled={uploadSaving} onClick={() => setUploadDialogOpen(false)}>Cancel</ActionButton>
          <ActionButton type="button" icon={<Upload />} className="button-primary" disabled={uploadSaving} onClick={() => { void handleUploadDocument(); }}>{uploadSaving ? 'Uploading…' : 'Upload'}</ActionButton>
        </>}>
        <label>Document type *<input type="text" value={uploadType} onChange={(e) => setUploadType(e.target.value)} /></label>
        <label>File *<input type="file" onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)} /></label>
        {uploadError && <p role="alert">{uploadError}</p>}
      </DialogShell>
      {/* Amend guarantor modal */}
      <DialogShell title='Amend guarantor' open={guarantorAmendOpen} onClose={() => { if (!guarantorAmendSaving) setGuarantorAmendOpen(false); }}
        footer={<>
          <ActionButton type='button' icon={<X />} className='button-secondary' disabled={guarantorAmendSaving} onClick={() => setGuarantorAmendOpen(false)}>Cancel</ActionButton>
          <ActionButton type='button' icon={<Save />} className='button-primary' disabled={guarantorAmendSaving} onClick={() => {
            const amountMinorUnits = toMinorUnits(guarantorAmendAmount);
            if (!guarantorAmendTarget || amountMinorUnits === null || amountMinorUnits <= 0) {
              setGuarantorAmendError('Enter a positive TZS amount with up to two decimal places.');
              return;
            }
            setGuarantorAmendSaving(true); setGuarantorAmendError(null);
            void apiSend('PUT', 
`
/api/access/loan-accounts/
$
{loan.id}/guarantors/
$
{guarantorAmendTarget}
`
, { amountMinorUnits })
              .then(() => {
                setGuarantorAmendOpen(false);
                return fetch(
`
/api/access/loan-accounts/
$
{loan.id}/guarantors
`
, { credentials: 'include' });
              }).then((r) => (r.ok ? r.json() : [])).then((d) => { if (Array.isArray(d)) setGuarantors(d); })
              .catch((e) => setGuarantorAmendError(e instanceof Error ? e.message : 'Failed'))
              .finally(() => setGuarantorAmendSaving(false));
          }}>{guarantorAmendSaving ? 'Saving...' : 'Save'}</ActionButton>
        </>}>
        <label>New guaranteed amount (TZS) *<input type='number' min='0.01' step='0.01' value={guarantorAmendAmount} onChange={(e) => setGuarantorAmendAmount(e.target.value)} /></label>
        {guarantorAmendError && <p role='alert'>{guarantorAmendError}</p>}
      </DialogShell>

      {/* Add collateral modal */}
      <DialogShell title='Add collateral' open={collateralDialogOpen} onClose={() => { if (!collateralSaving) setCollateralDialogOpen(false); }}
        footer={<>
          <ActionButton type='button' icon={<X />} className='button-secondary' disabled={collateralSaving} onClick={() => setCollateralDialogOpen(false)}>Cancel</ActionButton>
          <ActionButton type='button' icon={<Save />} className='button-primary' disabled={collateralSaving} onClick={() => {
            if (!loanId || !collateralForm.assetName.trim()) { setCollateralError('Enter asset name.'); return; }
            setCollateralSaving(true); setCollateralError(null);
             void apiSend('POST', `/api/access/loan-accounts/${loanId}/collaterals`, {
              assetName: collateralForm.assetName.trim(),
              type: collateralForm.type || 'Others',
              currentValuation: Number(collateralForm.currentValuation) || 0,
              blockAmount: Number(collateralForm.blockAmount) || 0,
            }).then(() => {
             }).then(() => {
               setCollateralDialogOpen(false);
               setCollateralForm({ assetName: '', type: '', currentValuation: '', blockAmount: '' });
              return fetch(`/api/access/loan-accounts/${loanId}/collaterals`, { credentials: 'include' });
             }).then((r) => (r.ok ? r.json() : [])).then((d) => { if (Array.isArray(d)) setCollaterals(d); })
               .catch((e) => setCollateralError(e instanceof Error ? e.message : 'Failed'))
               .finally(() => setCollateralSaving(false));
           }}>{collateralSaving ? 'Saving...' : 'Save'}</ActionButton>
        </>}>
        <label>Asset name *<input type='text' value={collateralForm.assetName} onChange={(e) => setCollateralForm((f) => ({ ...f, assetName: e.target.value }))} /></label>
        <label>Type<input type='text' value={collateralForm.type} onChange={(e) => setCollateralForm((f) => ({ ...f, type: e.target.value }))} /></label>
        <label>Current valuation<input type='number' value={collateralForm.currentValuation} onChange={(e) => setCollateralForm((f) => ({ ...f, currentValuation: e.target.value }))} /></label>
        <label>Block amount<input type='number' value={collateralForm.blockAmount} onChange={(e) => setCollateralForm((f) => ({ ...f, blockAmount: e.target.value }))} /></label>
        {collateralError && <p role='alert'>{collateralError}</p>}
      </DialogShell>
    </>
  );
}
