import ReportCategoryHub from './ReportCategoryHub';

const reports = [
  { title: 'Accrued Installments Report', route: '/reports/loan/AccruedInstallments' },
  { title: 'Accrued Interest Report', route: '/reports/loan/AccruedInterest' },
  { title: 'Active Loan Report', route: '/reports/loan/ActiveLoan' },
  { title: 'All Loan Report', route: '/reports/loan/AllLoan' },
  { title: 'Deferred Interest Report', route: '/reports/loan/DeferredInterest' },
  { title: 'Expected Loan Repayments Report', route: '/reports/loan/ExpectedLoanRepayments' },
  { title: 'Expected Payment By Date Report', route: '/reports/loan/ExpectedPaymentByDate' },
  { title: 'Expected Repayment Report', route: '/reports/loan/ExpectedRepayment' },
  { title: 'Fee Status Report', route: '/reports/loan/FeeStatus' },
  { title: 'Guarantors Report', route: '/reports/loan/Guarantors' },
  { title: 'Issued Loans And Arrears Report', route: '/reports/loan/IssuedLoansAndArrears' },
  { title: 'Loan Aging Report', route: '/reports/loan/LoanAging' },
  { title: 'Loan Arrears Report', route: '/reports/loan/LoanArrears' },
  { title: 'Loan Disbursement Report', route: '/reports/loan/LoanDisbursement' },
  { title: 'Loan Insurance Report', route: '/reports/loan/LoanInsurance' },
  { title: 'Loan Officer Income Report', route: '/reports/loan/LoanOfficerIncome' },
  { title: 'Loan Outstanding Report', route: '/reports/loan/LoanOutstanding' },
  { title: 'Loan Repayment Report', route: '/reports/loan/LoanRepayment' },
  { title: 'Loan Repayment Schedule Report', route: '/reports/loan/LoanRepaymentSchedule' },
  { title: 'Member Churn Report', route: '/reports/loan/MemberChurn' },
  { title: 'Paid Off Loans Report', route: '/reports/loan/PaidOffLoans' },
  { title: 'Pending Loan Applications', route: '/reports/loan/PendingLoanApplications' },
  { title: 'Portfolio Risk Report', route: '/reports/loan/PortfolioRisk' },
  { title: 'Risk Classification Of Assets', route: '/reports/loan/RiskClassificationOfAssets' },
  { title: 'Summarized Portfolio At Risk Report', route: '/reports/loan/SummarizedPortfolioAtRisk' },
  { title: 'Transaction Report', route: '/reports/loan/Transaction' },
  { title: 'Written Off Loan Report', route: '/reports/loan/WrittenOffLoan' },
  { title: 'Credit Reference Bureau Export', route: '/reports/loan/CrbExport' },
];

export default function LoanReportsHub() {
  return <ReportCategoryHub title="Loan reports" reports={reports} />;
}