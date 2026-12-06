import { useCallback, useEffect, useRef, useState } from 'react';
import { Plus, Save, X } from 'lucide-react';
import { apiGet, apiSend, isApiError } from '../api/client';
import { ActionButton } from '../ui/ActionButton';
import { DatePicker } from '../ui/DatePicker';
import { Modal } from '../ui/Modal';
import { usePagedRows } from '../ui/Pagination';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
import { useAuth } from '../session/AuthProvider';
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
  accountNumber: string;
  memberName: string;
  productName: string;
  loanOfficerName: string;
  status: string;
  tenure: number;
  tenureUnit: string;
  loanAmount: number;
  balance: number;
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

type LoanDetailPageProps = { loanId?: string };

export default function LoanDetailPage({ loanId }: LoanDetailPageProps) {
  const [loan, setLoan] = useState<LoanDetailView | null>(null);
  const [schedule, setSchedule] = useState<LoanScheduleRow[]>([]);
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [scheduleLoading, setScheduleLoading] = useState(true);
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
  const controllerRef = useRef<AbortController | null>(null);
  const { can } = useAuth();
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

  if (forbidden) return <ForbiddenState message="Your role cannot view loans." />;
  if (error) return <ErrorState message={error} />;
  if (loading) return <LoadingState label="Loading loan details…" />;
  if (!loan) return <EmptyState title="No loan." description="Loan not found." />;

  const section = (title: string, children: React.ReactNode) => (
    <div style={{ marginBottom: 'var(--space-4)' }}>
      <h3 style={{ borderBottom: '1px solid var(--color-border)', paddingBottom: 'var(--space-1)', marginBottom: 'var(--space-2)' }}>{title}</h3>
      {children}
    </div>
  );

  const row = (label: string, value: React.ReactNode) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: 'var(--space-1) 0', borderBottom: '1px solid var(--color-border)' }}>
      <span style={{ color: 'var(--color-text-muted)' }}>{label}</span>
      <span>{value}</span>
    </div>
  );

  const bool = (v: boolean) => (v ? 'Yes' : 'No');
  const money = (minorUnits: number) => `TZS ${(minorUnits / 100).toLocaleString('en-TZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <>
      <div className="shell-heading">
        <div>
          <h1>{loan.accountNumber}</h1>
        </div>
      </div>
      <section className="shell-panel" aria-label="Loan details">
        <div style={{ marginBottom: 'var(--space-3)' }}>
          <h2 style={{ margin: 0 }}>{loan.memberName}</h2>
          <p style={{ color: 'var(--color-text-muted)', margin: 'var(--space-1) 0' }}>
            {loan.productName} · {loan.status} · Last updated: N/A
          </p>
        </div>

        {section('Terms', <>
          {row('Minimum Loan Amount', loan.minimumLoanAmount?.toLocaleString())}
          {row('Maximum Loan Amount', loan.maximumLoanAmount?.toLocaleString())}
          {row('Tenure Period', `${loan.tenure} ${loan.tenureUnit}`)}
          {row('Grace Period', loan.gracePeriod)}
          {row('Interest On Grace Period', bool(loan.interestOnGracePeriod))}
          {row('Multiplier On Savings', loan.multiplierOnSavings)}
          {row('Multiplier On Shares', loan.multiplierOnShares)}
        </>)}

        {section('Settings', <>
          {row('Before Due Date Notification Days', loan.beforeDueDateNotificationDays)}
          {row('Number of Grace Period Before Moving Into Arrear', loan.gracePeriodBeforeArrear)}
          {row('Over Due Date Notification Days', loan.overDueDateNotificationDays)}
          {row('Number Of Days Before Becoming NPA', loan.daysBeforeNPA)}
          {row('After Default Notification Days', loan.afterDefaultNotificationDays)}
          {row('Loan Provisioning', loan.loanProvisioning || 'N/A')}
          {row('Enable Multiple Disbursements (Loan Tranche)', bool(loan.enableMultipleDisbursements))}
          {row('Enable Multiple Loans', bool(loan.enableMultipleLoans))}
          {row('Quick Loan', bool(loan.quickLoan))}
          {row('Exclude holidays on arrears', bool(loan.excludeHolidaysOnArrears))}
        </>)}

        {section('Interest', <>
          {row('Interest Rate', loan.interestRatePeriod
            ? `${loan.interestRate}% ${loan.interestRateType} per ${loan.interestRatePeriod}`
            : `${loan.interestRate}% ${loan.interestRateType} · Period not configured`)}
          {row('Interest Rate Calculation Method', loan.interestRateCalculationMethod)}
          {row('Fixed Yearly Interest', bool(loan.fixedYearlyInterest))}
          {row('Configure Type', loan.configureType)}
          {row('Accrual Interest Calculation Term', loan.accrualInterestCalculationTerm)}
          {row('Accrue interest after maturity', bool(loan.accrueInterestAfterMaturity))}
          {row('% cap on principal Borrowed is required', loan.capOnPrincipalBorrowed ?? 'N/A')}
        </>)}

        {section('Repayments', <>
          {row('Repayment Strategy', loan.repaymentStrategy)}
          {row('Advance Payment Strategy', loan.advancePaymentStrategy || 'N/A')}
          {row('Advance Payments Adjustment', loan.advancePaymentsAdjustment)}
          {row('Pre-closure Interest Calculation', loan.preClosureInterestCalculation || 'N/A')}
          {row('Recalculate Interest On Repayment', bool(loan.recalculateInterestOnRepayment))}
          {row('Recalculate Interest On Accrual', bool(loan.recalculateInterestOnAccrual))}
          {row('Interest Compounding On', loan.interestCompoundingOn || 'N/A')}
        </>)}

        {section('Repayment Schedule', scheduleLoading ? (
          <p role="status">Loading repayment schedule…</p>
        ) : scheduleError ? (
          <p role="alert">{scheduleError}</p>
        ) : schedule.length === 0 ? (
          <p style={{ color: 'var(--color-text-muted)' }}>The repayment schedule will appear after the loan is disbursed.</p>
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
                      <td>{new Date(`${item.dueDate}T00:00:00`).toLocaleDateString('en-GB')}</td>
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
        ))}

        {section('Recovery notices', <>
          {(loan.status === 'DELINQUENT' || loan.status === 'WRITTEN_OFF') && can('loans.edit') && (
            <ActionButton type="button" icon={<Plus />} className="button-secondary" onClick={() => {
              setNoticeIssuedOn(localDate());
              setNoticeError(null);
              setNoticeDialogOpen(true);
            }}>Record issued notice</ActionButton>
          )}
          {recoveryNotices.length === 0 ? (
            <p style={{ color: 'var(--color-text-muted)' }}>No recovery notices have been recorded.</p>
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
        </>)}

        {section('Guarantors and Collateral', <>
          {row('Guarantors', loan.guarantors)}
          {row('Minimum Number Of Guarantors', loan.minimumGuarantors)}
          {row('Collateral Type', loan.collateralType)}
          {row('Collateral Ratio', loan.collateralRatio)}
        </>)}

        {loan.charges && loan.charges.length > 0 && section('Loan Product Charges', (
          <div className="loan-applications-table-wrap">
            <table className="loan-applications-table">
              <thead>
                <tr>
                  <th scope="col">Payment Mode</th>
                  <th scope="col">Charge Name</th>
                  <th scope="col">Charge Fee Type</th>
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
        ))}

        <div style={{ marginTop: 'var(--space-3)' }}>
          <button type="button" className="button-secondary" onClick={() => window.history.back()}>Back</button>
        </div>
      </section>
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
