import { useCallback, useEffect, useRef, useState } from 'react';
import { usePagedRows } from '../ui/Pagination';
import { EmptyState, ErrorState, ForbiddenState, LoadingState } from '../ui/States';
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

type LoanDetailPageProps = { loanId?: string };

export default function LoanDetailPage({ loanId }: LoanDetailPageProps) {
  const [loan, setLoan] = useState<LoanDetailView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);
  const { visibleRows, pagination } = usePagedRows(loan?.charges ?? [], 'Loan product charges', 'charges');

  const load = useCallback(async () => {
    if (!loanId) return;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    setForbidden(false);
    try {
      const res = await fetch(`/api/access/loan-accounts/${loanId}`, { credentials: 'include', signal: controller.signal });
      if (!res.ok) {
        if (res.status === 403) setForbidden(true);
        else if (res.status === 404) setError('Loan not found.');
        else setError('Could not load loan details.');
        return;
      }
      const data = await res.json();
      if (controller.signal.aborted) return;
      setLoan(data);
    } catch {
      if (controller.signal.aborted) return;
      setError('Could not load loan details.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [loanId]);

  useEffect(() => {
    void load();
    return () => controllerRef.current?.abort();
  }, [load]);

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
          {row('Interest Rate', `${loan.interestRate}% per ${loan.interestRateType}`)}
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
    </>
  );
}
