import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Pencil, Plus, Printer, Save, X } from 'lucide-react';
import { apiGet, apiSend, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import { Modal } from '../ui/Modal';
import { usePagedRows } from '../ui/Pagination';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { RecordViewer } from '../ui/record-viewer/RecordViewer';
import type { ViewerItem, ViewerSection } from '../ui/record-viewer/types';
import { useAuth } from '../session/AuthProvider';
import { useRouter } from '../routing/router';
import { formatEnum } from '../ui/enumLabels';
import '../settings/branches.css';
import '../accounts/loan-applications.css';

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

type LoanDetailPageProps = { loanId?: string };

export default function LoanDetailPage({ loanId }: LoanDetailPageProps) {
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
  const [viewerItems, setViewerItems] = useState<ViewerItem[] | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const { can } = useAuth();
  const { navigate } = useRouter();
  const { visibleRows, pagination } = usePagedRows(loan?.charges ?? [], 'Loan product charges', 'charges');
  const { visibleRows: visibleSchedule, pagination: schedulePagination } = usePagedRows(schedule, 'Loan repayment schedule', 'schedule');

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

  // Load the loan's guarantors and resolve display names when the role allows reading clients.
  useEffect(() => {
    if (!loanId) return;
    const controller = new AbortController();
    const guarantorUrl = `/api/access/loan-accounts/${encodeURIComponent(loanId)}/guarantors`;
    void (async () => {
      const [guarantorRows, clients] = await Promise.all([
        fetch(guarantorUrl, { credentials: 'include', signal: controller.signal })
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
      sections.push({
        heading: 'Guarantors',
        text: 'No guarantors are recorded on this loan account.',
      });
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

  if (forbidden) return <ForbiddenState message="Your role cannot view loans." />;
  if (error) return <ErrorState message={error} />;
  if (loading) return <LoadingState label="Loading loan details…" />;
  if (!loan) return <EmptyState title="No loan." description="Loan not found." />;

  const bool = (v: boolean) => (v ? 'Yes' : 'No');
  const money = (minorUnits: number) => `TZS ${(minorUnits / 100).toLocaleString('en-TZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const heading = (title: string) => <h2 className="loan-detail-section-title">{title}</h2>;
  const details = (children: React.ReactNode) => <dl className="loan-account-detail-grid">{children}</dl>;
  const detail = (label: string, value: React.ReactNode) => (
    <div><dt>{label}</dt><dd>{value}</dd></div>
  );

  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>{loan.accountNumber}</h1>
        </div>
        <div className="panel-actions">
          <ActionButton type="button" icon={<Printer />} className="button-secondary" onClick={() => setViewerItems([buildViewerItem(loan)])}>Print</ActionButton>
          {can('loans.edit') && (
            <ActionButton type="button" icon={<Pencil />} className="button-secondary" onClick={() => navigate(`/account/loan/edit/${loan.id}`)}>Edit</ActionButton>
          )}
        </div>
      </div>
      <section className="shell-panel" aria-label="Loan details">
        <div className="loan-detail-header">
          <div>
            <h2>{loan.memberName}</h2>
            <p>{loan.productName} · {loan.loanOfficerName}</p>
          </div>
          <span className={`loan-detail-status loan-detail-status-${loan.status.toLowerCase()}`}>{formatEnum(loan.status)}</span>
        </div>

        <dl className="loan-detail-summary" aria-label="Loan summary">
          <div><dt>Loan amount</dt><dd>{formatAmount(loan.loanAmount)}</dd></div>
          <div><dt>Outstanding balance</dt><dd>{formatAmount(loan.balance)}</dd></div>
          <div><dt>Disbursed principal</dt><dd>{formatMinor(loan.disbursedPrincipalMinorUnits)}</dd></div>
          <div><dt>Repaid principal</dt><dd>{formatMinor(loan.repaidPrincipalMinorUnits)}</dd></div>
          <div><dt>Overdue days</dt><dd>{loan.overdueDays ?? 0}</dd></div>
          <div><dt>Provisioning</dt><dd>{formatEnum(loan.provisioningStatus)}</dd></div>
          <div><dt>Created date</dt><dd>{formatDate(loan.createdAt)}</dd></div>
          <div><dt>Tenure</dt><dd>{loan.tenure} {loan.tenureUnit}</dd></div>
        </dl>

        <section className="loan-detail-section">
          {heading('Terms')}
          {details(<>
            {detail('Minimum loan amount', loan.minimumLoanAmount?.toLocaleString())}
            {detail('Maximum loan amount', loan.maximumLoanAmount?.toLocaleString())}
            {detail('Tenure period', `${loan.tenure} ${loan.tenureUnit}`)}
            {detail('Grace period', loan.gracePeriod)}
            {detail('Interest on grace period', bool(loan.interestOnGracePeriod))}
            {detail('Multiplier on savings', loan.multiplierOnSavings)}
            {detail('Multiplier on shares', loan.multiplierOnShares)}
          </>)}
        </section>

        <section className="loan-detail-section">
          {heading('Settings')}
          {details(<>
            {detail('Before due date notification days', loan.beforeDueDateNotificationDays)}
            {detail('Grace period before arrear', loan.gracePeriodBeforeArrear)}
            {detail('Overdue date notification days', loan.overDueDateNotificationDays)}
            {detail('Days before becoming NPA', loan.daysBeforeNPA)}
            {detail('After default notification days', loan.afterDefaultNotificationDays)}
            {detail('Loan provisioning', loan.loanProvisioning || 'N/A')}
            {detail('Enable multiple disbursements', bool(loan.enableMultipleDisbursements))}
            {detail('Enable multiple loans', bool(loan.enableMultipleLoans))}
            {detail('Quick loan', bool(loan.quickLoan))}
            {detail('Exclude holidays on arrears', bool(loan.excludeHolidaysOnArrears))}
          </>)}
        </section>

        <section className="loan-detail-section">
          {heading('Interest')}
          {details(<>
            {detail('Interest rate', loan.interestRatePeriod
              ? `${loan.interestRate}% ${loan.interestRateType} per ${loan.interestRatePeriod}`
              : `${loan.interestRate}% ${loan.interestRateType} · Period not configured`)}
            {detail('Interest rate calculation method', loan.interestRateCalculationMethod)}
            {detail('Fixed yearly interest', bool(loan.fixedYearlyInterest))}
            {detail('Configure type', loan.configureType)}
            {detail('Accrual interest calculation term', loan.accrualInterestCalculationTerm)}
            {detail('Accrue interest after maturity', bool(loan.accrueInterestAfterMaturity))}
            {detail('% cap on principal borrowed', loan.capOnPrincipalBorrowed ?? 'N/A')}
          </>)}
        </section>

        <section className="loan-detail-section">
          {heading('Repayments')}
          {details(<>
            {detail('Repayment strategy', loan.repaymentStrategy)}
            {detail('Advance payment strategy', loan.advancePaymentStrategy || 'N/A')}
            {detail('Advance payments adjustment', loan.advancePaymentsAdjustment)}
            {detail('Pre-closure interest calculation', loan.preClosureInterestCalculation || 'N/A')}
            {detail('Recalculate interest on repayment', bool(loan.recalculateInterestOnRepayment))}
            {detail('Recalculate interest on accrual', bool(loan.recalculateInterestOnAccrual))}
            {detail('Interest compounding on', loan.interestCompoundingOn || 'N/A')}
          </>)}
        </section>

        <section className="loan-detail-section">
          {heading('Repayment schedule')}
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
        </section>

        <section className="loan-detail-section">
          {heading('Guarantors')}
          {guarantors.length === 0 ? (
            <p className="loan-detail-empty">No guarantors are recorded on this loan account.</p>
          ) : (
            <div className="loan-applications-table-wrap">
              <table className="loan-applications-table">
                <thead>
                  <tr><th scope="col">Guarantor</th><th scope="col">Guaranteed amount</th><th scope="col">Recorded</th></tr>
                </thead>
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
        </section>

        <section className="loan-detail-section">
          {heading('Guarantor and collateral policy')}
          {details(<>
            {detail('Guarantors', loan.guarantors)}
            {detail('Minimum number of guarantors', loan.minimumGuarantors)}
            {detail('Collateral type', loan.collateralType)}
            {detail('Collateral ratio', loan.collateralRatio)}
          </>)}
        </section>

        <section className="loan-detail-section">
          {heading('Recovery notices')}
          {(loan.status === 'DELINQUENT' || loan.status === 'WRITTEN_OFF') && can('loans.edit') && (
            <div className="loan-detail-section-actions">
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
        </section>

        {loan.charges && loan.charges.length > 0 && (
          <section className="loan-detail-section">
            {heading('Loan product charges')}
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
          </section>
        )}

        <div className="loan-detail-footer">
          <ActionButton type="button" icon={<ArrowLeft />} className="button-secondary" onClick={() => navigate('/account/loan')}>Back to loans</ActionButton>
        </div>
      </section>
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
