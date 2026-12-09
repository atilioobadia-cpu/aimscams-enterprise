import { useCallback, useEffect, useRef, useState } from 'react';
import { apiGet, apiSend, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import { Modal } from '../ui/Modal';
import { usePagedRows } from '../ui/Pagination';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { RecordViewer } from '../ui/record-viewer/RecordViewer';
import type { ViewerItem, ViewerSection } from '../ui/record-viewer/types';
import { closeDialogWithMotion } from '../ui/dialogMotion';
import { useAuth } from '../session/AuthProvider';
import { useRouter } from '../routing/router';
import { formatEnum } from '../ui/enumLabels';
import { Pencil, Plus, Printer, Save, X } from 'lucide-react';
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
};

type LoanDetailView = {
  id: string;
  loanApplicationId?: string | null;
  accountNumber: string;
  memberName: string;
  productName: string;
  loanOfficerName: string;
  status: string;
  tenure: number;
  tenureUnit: string;
  loanAmount: number;
  balance: number;
  disbursedPrincipalMinorUnits: number;
  repaidPrincipalMinorUnits: number;
  provisionedMinorUnits: number;
  overdueDays: number;
  provisioningStatus: string | null;
  createdAt: string;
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
  principalPaidMinorUnits: number;
  interestPaidMinorUnits: number;
};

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

const TABS = ['Overview', 'Interest', 'Schedule', 'Guarantors', 'Charges', 'Recovery'] as const;

function localDate(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

function formatDate(value: string | null | undefined): string {
  return value && !Number.isNaN(new Date(value).getTime()) ? new Date(value).toLocaleDateString('en-GB') : '—';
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

type LoanDetailPageProps = { loanId?: string; onClose?: () => void };

export default function LoanDetailPage({ loanId, onClose }: LoanDetailPageProps) {
  const [loan, setLoan] = useState<LoanDetailView | null>(null);
  const [schedule, setSchedule] = useState<LoanScheduleRow[]>([]);
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [scheduleLoading, setScheduleLoading] = useState(true);
  const [guarantors, setGuarantors] = useState<LoanGuarantorRow[]>([]);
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
  const [viewerItems, setViewerItems] = useState<ViewerItem[] | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { can } = useAuth();
  const { navigate } = useRouter();
  const { visibleRows, pagination } = usePagedRows(loan?.charges ?? [], 'Loan product charges', 'charges');
  const { visibleRows: visibleSchedule, pagination: schedulePagination } = usePagedRows(schedule, 'Loan repayment schedule', 'schedule');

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
      if (scheduleRes.ok) {
        setSchedule(await scheduleRes.json());
      } else {
        setSchedule([]);
        setScheduleError(scheduleRes.status === 403
          ? 'Your role cannot view the repayment schedule.'
          : 'Could not load the repayment schedule.');
      }
    } catch {
      if (controller.signal.aborted) return;
      setError('Could not load loan details.');
    } finally {
      if (!controller.signal.aborted) setScheduleLoading(false);
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [loanId]);

  useEffect(() => {
    void load();
    return () => controllerRef.current?.abort();
  }, [load]);

  useEffect(() => {
    if (!loanId) return;
    const controller = new AbortController();
    apiGet<RecoveryNotice[]>(`/api/access/loan-accounts/${encodeURIComponent(loanId)}/recovery-notices`, controller.signal)
      .then((rows) => { if (!controller.signal.aborted) setRecoveryNotices(rows); })
      .catch(() => { if (!controller.signal.aborted) setRecoveryNotices([]); });
    return () => controller.abort();
  }, [loanId]);

  useEffect(() => {
    if (!loanId) return;
    const controller = new AbortController();
    void (async () => {
      const [guarantorRows, clients] = await Promise.all([
        fetch(`/api/access/loan-accounts/${encodeURIComponent(loanId)}/guarantors`, { credentials: 'include', signal: controller.signal })
          .then((res) => (res.ok ? res.json() : []))
          .catch(() => []),
        fetch('/api/clients', { credentials: 'include', signal: controller.signal })
          .then((res) => (res.ok ? res.json() : []))
          .catch(() => []),
      ]);
      if (controller.signal.aborted) return;
      const nameById = new Map<string, string>(
        (Array.isArray(clients) ? clients : []).map((client) => [String(client.id), String(client.fullName ?? '')]),
      );
      setGuarantors(
        (Array.isArray(guarantorRows) ? guarantorRows : []).map((row) => ({
          ...row,
          guarantorName: row.guarantorName || nameById.get(String(row.guarantorClientId)) || undefined,
        })),
      );
    })();
    return () => controller.abort();
  }, [loanId]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: dialog mounts only after data loads
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      try { dialog.showModal(); } catch { /* ignore */ }
    }
    return () => { if (dialog?.open) dialog.close(); };
  }, [loading, loan, error]);

  async function recordRecoveryNotice() {
    if (!loanId || !noticeIssuedOn || !noticeEvidenceReference.trim()) {
      setNoticeError('Enter the notice date and the external delivery evidence reference.');
      return;
    }
    setNoticeSaving(true);
    setNoticeError(null);
    try {
      const notice = await apiSend<RecoveryNotice>('POST',
        `/api/access/loan-accounts/${encodeURIComponent(loanId)}/recovery-notices`, {
          issuedOn: noticeIssuedOn,
          deliveryMethod: noticeMethod,
          evidenceReference: noticeEvidenceReference.trim(),
        });
      setRecoveryNotices((rows) => [notice, ...rows]);
      setNoticeDialogOpen(false);
      setNoticeEvidenceReference('');
    } catch (cause: unknown) {
      setNoticeError(isApiError(cause) ? cause.message : cause instanceof Error ? cause.message : 'Recovery notice could not be recorded.');
    } finally {
      setNoticeSaving(false);
    }
  }

  function buildViewerItem(current: LoanDetailView): ViewerItem {
    const bool = (v: boolean) => (v ? 'Yes' : 'No');
    const sections: ViewerSection[] = [
      {
        heading: 'Summary',
        fields: [
          { label: 'Account number', value: current.accountNumber },
          { label: 'Member name', value: current.memberName },
          { label: 'Product', value: current.productName },
          { label: 'Loan officer', value: current.loanOfficerName },
          { label: 'Status', value: formatEnum(current.status) },
          { label: 'Created date', value: formatDate(current.createdAt) },
          { label: 'Loan amount', value: formatAmount(current.loanAmount) },
          { label: 'Outstanding balance', value: formatAmount(current.balance) },
          { label: 'Disbursed principal', value: formatMinor(current.disbursedPrincipalMinorUnits) },
          { label: 'Repaid principal', value: formatMinor(current.repaidPrincipalMinorUnits) },
          { label: 'Overdue days', value: String(current.overdueDays ?? 0) },
          { label: 'Provisioning status', value: formatEnum(current.provisioningStatus) },
        ],
      },
      {
        heading: 'Terms',
        fields: [
          { label: 'Tenure', value: `${current.tenure} ${current.tenureUnit}` },
          { label: 'Minimum loan amount', value: String(current.minimumLoanAmount ?? 'N/A') },
          { label: 'Maximum loan amount', value: String(current.maximumLoanAmount ?? 'N/A') },
          { label: 'Grace period', value: String(current.gracePeriod) },
          { label: 'Interest on grace period', value: bool(current.interestOnGracePeriod) },
          { label: 'Multiplier on savings', value: String(current.multiplierOnSavings) },
          { label: 'Multiplier on shares', value: String(current.multiplierOnShares) },
        ],
      },
      {
        heading: 'Interest',
        fields: [
          { label: 'Interest rate', value: current.interestRatePeriod
            ? `${current.interestRate}% ${current.interestRateType} per ${current.interestRatePeriod}`
            : `${current.interestRate}% ${current.interestRateType}` },
          { label: 'Calculation method', value: current.interestRateCalculationMethod },
          { label: 'Fixed yearly interest', value: bool(current.fixedYearlyInterest) },
          { label: 'Configure type', value: current.configureType },
          { label: 'Accrual term', value: current.accrualInterestCalculationTerm },
          { label: 'Accrue interest after maturity', value: bool(current.accrueInterestAfterMaturity) },
          { label: 'Cap on principal borrowed', value: current.capOnPrincipalBorrowed == null ? 'N/A' : String(current.capOnPrincipalBorrowed) },
        ],
      },
      {
        heading: 'Repayments',
        fields: [
          { label: 'Repayment strategy', value: current.repaymentStrategy },
          { label: 'Advance payment strategy', value: current.advancePaymentStrategy || 'N/A' },
          { label: 'Advance payments adjustment', value: current.advancePaymentsAdjustment },
          { label: 'Pre-closure interest calculation', value: current.preClosureInterestCalculation || 'N/A' },
          { label: 'Recalculate interest on repayment', value: bool(current.recalculateInterestOnRepayment) },
          { label: 'Recalculate interest on accrual', value: bool(current.recalculateInterestOnAccrual) },
          { label: 'Interest compounding on', value: current.interestCompoundingOn || 'N/A' },
        ],
      },
    ];

    if (guarantors.length > 0) {
      sections.push({
        heading: 'Guarantors',
        table: {
          columns: ['Guarantor', 'Guaranteed amount', 'Recorded'],
          rows: guarantors.map((g) => [
            g.guarantorName || g.guarantorClientId,
            formatMinor(g.guaranteedAmountMinorUnits),
            formatDate(g.createdAt),
          ]),
        },
      });
    } else {
      sections.push({ heading: 'Guarantors', text: 'No guarantors are recorded on this loan account.' });
    }

    sections.push({
      heading: 'Guarantor and collateral policy',
      fields: [
        { label: 'Guarantors', value: current.guarantors },
        { label: 'Minimum guarantors', value: String(current.minimumGuarantors) },
        { label: 'Collateral type', value: current.collateralType },
        { label: 'Collateral ratio', value: String(current.collateralRatio) },
      ],
    });

    if (schedule.length > 0) {
      sections.push({
        heading: 'Repayment schedule',
        table: {
          columns: ['Installment', 'Due date', 'Principal due', 'Interest due', 'Principal paid', 'Interest paid', 'Remaining'],
          rows: schedule.map((item) => {
            const remaining = (item.principalDueMinorUnits - item.principalPaidMinorUnits)
              + (item.interestDueMinorUnits - item.interestPaidMinorUnits);
            return [
              String(item.sequence),
              formatDate(`${item.dueDate}T00:00:00`),
              formatMinor(item.principalDueMinorUnits),
              formatMinor(item.interestDueMinorUnits),
              formatMinor(item.principalPaidMinorUnits),
              formatMinor(item.interestPaidMinorUnits),
              formatMinor(remaining),
            ];
          }),
        },
      });
    }

    if (current.charges && current.charges.length > 0) {
      sections.push({
        heading: 'Loan product charges',
        table: {
          columns: ['Payment mode', 'Charge name', 'Fee type', 'Component', 'Value'],
          rows: current.charges.map((c) => [c.paymentMode, c.chargeName, c.chargeFeeType, c.component, String(c.value)]),
        },
      });
    }

    return {
      id: `loan-${current.id}`,
      type: 'record',
      title: current.accountNumber,
      subtitle: `${current.memberName} · ${current.productName}`,
      requires: 'loans.view',
      sections,
    };
  }

  const bool = (v: boolean) => (v ? 'Yes' : 'No');

  return (
    <>
      <dialog
        ref={dialogRef}
        className="client-preview-dialog client-detail-dialog"
        aria-labelledby="loan-detail-title"
        onCancel={(event) => { event.preventDefault(); closeDialogWithMotion(dialogRef.current, close); }}
      >
        <div className="client-preview-header">
          <h2 id="loan-detail-title">Loan details</h2>
          <button type="button" className="client-preview-close" onClick={() => closeDialogWithMotion(dialogRef.current, close)} aria-label="Close" title="Close">&times;</button>
        </div>
        <div className="client-preview-body">
          {forbidden ? (
            <ForbiddenState message="Your role cannot view loans." />
          ) : error ? (
            <ErrorState message={error} onRetry={() => void load()} />
          ) : loading ? (
            <LoadingState label="Loading loan details…" />
          ) : !loan ? (
            <EmptyState title="No loan." description="Loan not found." />
          ) : (
            <>
              {/* Header card */}
              <div className="client-detail-section" style={{ marginBottom: 'var(--space-3)' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'minmax(220px, 1fr) auto auto', gap: 'var(--space-3)', alignItems: 'center', padding: 'var(--space-2)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', minWidth: 0 }}>
                    <div style={{ width: '48px', height: '48px', borderRadius: '50%', background: 'var(--color-surface-3)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: '16px', color: 'var(--color-text-muted)', flexShrink: 0 }}>
                      {loan.accountNumber.slice(-2)}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <h2 className="loan-detail-account" style={{ margin: 0, fontSize: '16px', textTransform: 'uppercase', overflowWrap: 'anywhere' }}>{loan.accountNumber}</h2>
                      <div style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)' }}>{loan.memberName}</div>
                      <div style={{ color: 'var(--color-text-muted)', fontSize: 'var(--font-size-small)' }}>{loan.productName} · {loan.loanOfficerName}</div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap', justifyContent: 'center' }}>
                    <div style={{ textAlign: 'center' }}><div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>Status</div><span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: '4px', background: 'var(--color-surface-3)', color: 'var(--color-text)', fontSize: 'var(--font-size-small)', fontWeight: 600 }}>{formatEnum(loan.status)}</span></div>
                    <div style={{ textAlign: 'center' }}><div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>Loan amount</div><div style={{ fontWeight: 600 }}>{formatAmount(loan.loanAmount)}</div></div>
                    <div style={{ textAlign: 'center' }}><div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>Balance</div><div style={{ fontWeight: 600 }}>{formatAmount(loan.balance)}</div></div>
                    <div style={{ textAlign: 'center' }}><div style={{ fontSize: 'var(--font-size-small)', color: 'var(--color-text-muted)' }}>Created</div><div>{formatDate(loan.createdAt)}</div></div>
                  </div>
                  <div style={{ display: 'flex', gap: 'var(--space-2)', justifyContent: 'flex-end', flexShrink: 0 }}>
                    {can('loans.edit') && (
                      <button type="button" onClick={() => { close(); navigate(`/account/loan/edit/${loan.id}`); }}>
                        <Pencil size={14} /> Edit
                      </button>
                    )}
                    <button type="button" onClick={() => setViewerItems([buildViewerItem(loan)])}>
                      <Printer size={14} /> Print
                    </button>
                  </div>
                </div>
              </div>

              <nav className="client-detail-tabs" aria-label="Loan sections" style={{ marginTop: 'var(--space-3)' }}>
                {TABS.map((t, i) => (
                  <button key={t} type="button" className={activeTab === i ? 'is-active' : ''} aria-pressed={activeTab === i} onClick={() => setActiveTab(i)}>{t}</button>
                ))}
              </nav>

              {activeTab === 0 && (
                <div style={{ marginTop: 'var(--space-3)' }}>
                  <div className="client-detail-summary" style={{ marginBottom: 'var(--space-3)' }}>
                    <div><dt>Loan amount</dt><dd>{formatAmount(loan.loanAmount)}</dd></div>
                    <div><dt>Outstanding balance</dt><dd>{formatAmount(loan.balance)}</dd></div>
                    <div><dt>Disbursed principal</dt><dd>{formatMinor(loan.disbursedPrincipalMinorUnits)}</dd></div>
                    <div><dt>Repaid principal</dt><dd>{formatMinor(loan.repaidPrincipalMinorUnits)}</dd></div>
                    <div><dt>Overdue days</dt><dd>{loan.overdueDays ?? 0}</dd></div>
                    <div><dt>Provisioning</dt><dd>{formatEnum(loan.provisioningStatus)}</dd></div>
                    <div><dt>Created date</dt><dd>{formatDate(loan.createdAt)}</dd></div>
                    <div><dt>Tenure</dt><dd>{loan.tenure} {loan.tenureUnit}</dd></div>
                  </div>

                  <div className="client-detail-section">
                    <h3>Terms</h3>
                    <dl>
                      <dt>Minimum loan amount</dt><dd>{loan.minimumLoanAmount?.toLocaleString() ?? 'N/A'}</dd>
                      <dt>Maximum loan amount</dt><dd>{loan.maximumLoanAmount?.toLocaleString() ?? 'N/A'}</dd>
                      <dt>Tenure period</dt><dd>{loan.tenure} {loan.tenureUnit}</dd>
                      <dt>Grace period</dt><dd>{loan.gracePeriod}</dd>
                      <dt>Interest on grace period</dt><dd>{bool(loan.interestOnGracePeriod)}</dd>
                      <dt>Multiplier on savings</dt><dd>{loan.multiplierOnSavings}</dd>
                      <dt>Multiplier on shares</dt><dd>{loan.multiplierOnShares}</dd>
                    </dl>
                  </div>

                  <div className="client-detail-section" style={{ marginTop: 'var(--space-3)' }}>
                    <h3>Settings</h3>
                    <dl>
                      <dt>Before due date notification days</dt><dd>{loan.beforeDueDateNotificationDays}</dd>
                      <dt>Grace period before arrear</dt><dd>{loan.gracePeriodBeforeArrear}</dd>
                      <dt>Over due date notification days</dt><dd>{loan.overDueDateNotificationDays}</dd>
                      <dt>Days before becoming NPA</dt><dd>{loan.daysBeforeNPA}</dd>
                      <dt>After default notification days</dt><dd>{loan.afterDefaultNotificationDays}</dd>
                      <dt>Loan provisioning</dt><dd>{loan.loanProvisioning || 'N/A'}</dd>
                      <dt>Enable multiple disbursements</dt><dd>{bool(loan.enableMultipleDisbursements)}</dd>
                      <dt>Enable multiple loans</dt><dd>{bool(loan.enableMultipleLoans)}</dd>
                      <dt>Quick loan</dt><dd>{bool(loan.quickLoan)}</dd>
                      <dt>Exclude holidays on arrears</dt><dd>{bool(loan.excludeHolidaysOnArrears)}</dd>
                    </dl>
                  </div>
                </div>
              )}

              {activeTab === 1 && (
                <div style={{ marginTop: 'var(--space-3)' }}>
                  <div className="client-detail-section">
                    <h3>Interest</h3>
                    <dl>
                      <dt>Interest rate</dt><dd>{loan.interestRatePeriod
                        ? `${loan.interestRate}% ${loan.interestRateType} per ${loan.interestRatePeriod}`
                        : `${loan.interestRate}% ${loan.interestRateType} · Period not configured`}</dd>
                      <dt>Interest rate calculation method</dt><dd>{loan.interestRateCalculationMethod}</dd>
                      <dt>Fixed yearly interest</dt><dd>{bool(loan.fixedYearlyInterest)}</dd>
                      <dt>Configure type</dt><dd>{loan.configureType}</dd>
                      <dt>Accrual interest calculation term</dt><dd>{loan.accrualInterestCalculationTerm}</dd>
                      <dt>Accrue interest after maturity</dt><dd>{bool(loan.accrueInterestAfterMaturity)}</dd>
                      <dt>Cap on principal borrowed</dt><dd>{loan.capOnPrincipalBorrowed ?? 'N/A'}</dd>
                    </dl>
                  </div>

                  <div className="client-detail-section" style={{ marginTop: 'var(--space-3)' }}>
                    <h3>Repayments</h3>
                    <dl>
                      <dt>Repayment strategy</dt><dd>{loan.repaymentStrategy}</dd>
                      <dt>Advance payment strategy</dt><dd>{loan.advancePaymentStrategy || 'N/A'}</dd>
                      <dt>Advance payments adjustment</dt><dd>{loan.advancePaymentsAdjustment}</dd>
                      <dt>Pre-closure interest calculation</dt><dd>{loan.preClosureInterestCalculation || 'N/A'}</dd>
                      <dt>Recalculate interest on repayment</dt><dd>{bool(loan.recalculateInterestOnRepayment)}</dd>
                      <dt>Recalculate interest on accrual</dt><dd>{bool(loan.recalculateInterestOnAccrual)}</dd>
                      <dt>Interest compounding on</dt><dd>{loan.interestCompoundingOn || 'N/A'}</dd>
                    </dl>
                  </div>
                </div>
              )}

              {activeTab === 2 && (
                <div style={{ marginTop: 'var(--space-3)' }}>
                  {scheduleLoading ? (
                    <p role="status">Loading repayment schedule…</p>
                  ) : scheduleError ? (
                    <p role="alert">{scheduleError}</p>
                  ) : schedule.length === 0 ? (
                    <p className="loan-detail-empty">The repayment schedule will appear after the loan is disbursed.</p>
                  ) : (
                    <div className="loan-applications-table-wrap">
                      <table className="loan-applications-table">
                        <thead>
                          <tr>
                            <th scope="col">Installment</th>
                            <th scope="col">Due date</th>
                            <th scope="col">Principal due</th>
                            <th scope="col">Interest due</th>
                            <th scope="col">Total due</th>
                            <th scope="col">Principal paid</th>
                            <th scope="col">Interest paid</th>
                            <th scope="col">Remaining</th>
                          </tr>
                        </thead>
                        <tbody>
                          {visibleSchedule.map((item) => {
                            const principalRemaining = item.principalDueMinorUnits - item.principalPaidMinorUnits;
                            const interestRemaining = item.interestDueMinorUnits - item.interestPaidMinorUnits;
                            return (
                              <tr key={item.id}>
                                <td>{item.sequence}</td>
                                <td>{formatDate(`${item.dueDate}T00:00:00`)}</td>
                                <td>{money(item.principalDueMinorUnits)}</td>
                                <td>{money(item.interestDueMinorUnits)}</td>
                                <td>{money(item.principalDueMinorUnits + item.interestDueMinorUnits)}</td>
                                <td>{money(item.principalPaidMinorUnits)}</td>
                                <td>{money(item.interestPaidMinorUnits)}</td>
                                <td>{money(principalRemaining + interestRemaining)}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                      {schedulePagination}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 3 && (
                <div style={{ marginTop: 'var(--space-3)' }}>
                  <div className="client-detail-section" style={{ marginBottom: 'var(--space-3)' }}>
                    <h3>Guarantors</h3>
                    {guarantors.length === 0 ? (
                      <p className="loan-detail-empty">No guarantors are recorded on this loan account.</p>
                    ) : (
                      <div className="loan-applications-table-wrap">
                        <table className="loan-applications-table">
                          <thead><tr><th scope="col">Guarantor</th><th scope="col">Guaranteed amount</th><th scope="col">Recorded</th></tr></thead>
                          <tbody>
                            {guarantors.map((guarantor) => (
                              <tr key={guarantor.id}>
                                <td>{guarantor.guarantorName || guarantor.guarantorClientId}</td>
                                <td>{money(guarantor.guaranteedAmountMinorUnits)}</td>
                                <td>{formatDate(guarantor.createdAt)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  <div className="client-detail-section">
                    <h3>Guarantor and collateral policy</h3>
                    <dl>
                      <dt>Guarantors</dt><dd>{loan.guarantors}</dd>
                      <dt>Minimum number of guarantors</dt><dd>{loan.minimumGuarantors}</dd>
                      <dt>Collateral type</dt><dd>{loan.collateralType}</dd>
                      <dt>Collateral ratio</dt><dd>{loan.collateralRatio}</dd>
                    </dl>
                  </div>
                </div>
              )}

              {activeTab === 4 && (
                <div style={{ marginTop: 'var(--space-3)' }}>
                  {!loan.charges || loan.charges.length === 0 ? (
                    <p className="loan-detail-empty">No charges are configured for this loan product.</p>
                  ) : (
                    <div className="loan-applications-table-wrap">
                      <table className="loan-applications-table">
                        <thead>
                          <tr>
                            <th scope="col">Payment mode</th>
                            <th scope="col">Charge name</th>
                            <th scope="col">Charge fee type</th>
                            <th scope="col">Component</th>
                            <th scope="col">Value</th>
                          </tr>
                        </thead>
                        <tbody>
                          {visibleRows.map((c) => (
                            <tr key={c.id}>
                              <td>{c.paymentMode}</td>
                              <td>{c.chargeName}</td>
                              <td>{c.chargeFeeType}</td>
                              <td>{c.component}</td>
                              <td>{c.value}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {pagination}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 5 && (
                <div style={{ marginTop: 'var(--space-3)' }}>
                  {(loan.status === 'DELINQUENT' || loan.status === 'WRITTEN_OFF') && can('loans.edit') && (
                    <div style={{ marginBottom: 'var(--space-2)' }}>
                      <ActionButton type="button" icon={<Plus />} className="button-secondary" onClick={() => {
                        setNoticeIssuedOn(localDate());
                        setNoticeError(null);
                        setNoticeDialogOpen(true);
                      }}>Record issued notice</ActionButton>
                    </div>
                  )}
                  {recoveryNotices.length === 0 ? (
                    <p className="loan-detail-empty">No recovery notices have been recorded.</p>
                  ) : (
                    <div className="loan-applications-table-wrap">
                      <table className="loan-applications-table">
                        <thead><tr><th scope="col">Issued</th><th scope="col">Method</th><th scope="col">Evidence reference</th><th scope="col">Eligible from</th><th scope="col">Status</th></tr></thead>
                        <tbody>{recoveryNotices.map((notice) => <tr key={notice.id}>
                          <td>{notice.issuedOn}</td><td>{notice.deliveryMethod}</td><td>{notice.evidenceReference}</td><td>{notice.earliestRecoveryOn}</td><td>{notice.status}</td>
                        </tr>)}</tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </dialog>

      {viewerItems && (
        <RecordViewer items={viewerItems} onClose={() => setViewerItems(null)} />
      )}

      <Modal title="Record issued recovery notice" open={noticeDialogOpen} onClose={() => { if (!noticeSaving) setNoticeDialogOpen(false); }}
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
      </Modal>
    </>
  );
}
