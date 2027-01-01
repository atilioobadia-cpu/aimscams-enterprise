import ReportCategoryHub from './ReportCategoryHub';

const reports = [
  { title: 'Accrued Installments Report', route: '/reports/loan/AccruedInstallments', desc: 'Tracks accrued loan installments across active schedules.' },
  { title: 'Accrued Interest Report', route: '/reports/loan/AccruedInterest', desc: 'Summarizes accrued interest balances across loan accounts.' },
  { title: 'Active Loan Report', route: '/reports/loan/ActiveLoan', desc: 'Lists active disbursed loans with principal, interest, and arrears.' },
  { title: 'All Loan Report', route: '/reports/loan/AllLoan', desc: 'Comprehensive view of all loans across every lifecycle status.' },
  { title: 'Deferred Interest Report', route: '/reports/loan/DeferredInterest', desc: 'Tracks deferred interest amounts not yet recognized as income.' },
  { title: 'Expected Loan Repayments Report', route: '/reports/loan/ExpectedLoanRepayments', desc: 'Forecasts upcoming principal and interest repayments due.' },
  { title: 'Expected Payment By Date Report', route: '/reports/loan/ExpectedPaymentByDate', desc: 'Groups expected loan repayments by scheduled due date.' },
  { title: 'Expected Repayment Report', route: '/reports/loan/ExpectedRepayment', desc: 'Details scheduled repayments expected within the selected period.' },
  { title: 'Fee Status Report', route: '/reports/loan/FeeStatus', desc: 'Shows billed, collected, and outstanding loan fees.' },
  { title: 'Guarantors Report', route: '/reports/loan/Guarantors', desc: 'Lists loan guarantors and their guaranteed exposure amounts.' },
  { title: 'Issued Loans And Arrears Report', route: '/reports/loan/IssuedLoansAndArrears', desc: 'Compares disbursed loan volumes against current arrears.' },
  { title: 'Loan Aging Report', route: '/reports/loan/LoanAging', desc: 'Buckets overdue loan balances across standard aging intervals.' },
  { title: 'Loan Arrears Report', route: '/reports/loan/LoanArrears', desc: 'Details delinquent loans with overdue days and unpaid amounts.' },
  { title: 'Loan Disbursement Report', route: '/reports/loan/LoanDisbursement', desc: 'Lists loans disbursed during the selected date range.' },
  { title: 'Loan Insurance Report', route: '/reports/loan/LoanInsurance', desc: 'Tracks loan insurance premiums and covered facilities.' },
  { title: 'Loan Officer Income Report', route: '/reports/loan/LoanOfficerIncome', desc: 'Breaks down interest and fee income by loan officer.' },
  { title: 'Loan Outstanding Report', route: '/reports/loan/LoanOutstanding', desc: 'Shows outstanding principal, interest, and fee balances.' },
  { title: 'Loan Repayment Report', route: '/reports/loan/LoanRepayment', desc: 'Lists loan repayment receipts posted in the selected period.' },
  { title: 'Loan Repayment Schedule Report', route: '/reports/loan/LoanRepaymentSchedule', desc: 'Displays installment-level repayment schedules for loans.' },
  { title: 'Member Churn Report', route: '/reports/loan/MemberChurn', desc: 'Summarizes active, new, and exited member movement over a period.' },
  { title: 'Paid Off Loans Report', route: '/reports/loan/PaidOffLoans', desc: 'Lists loans that have been settled and closed in full.' },
  { title: 'Pending Loan Applications', route: '/reports/loan/PendingLoanApplications', desc: 'Reviews loan applications awaiting assessment or approval.' },
  { title: 'Portfolio Risk Report', route: '/reports/loan/PortfolioRisk', desc: 'Analyzes portfolio at risk ratios across branches and products.' },
  { title: 'Risk Classification Of Assets', route: '/reports/loan/RiskClassificationOfAssets', desc: 'Classifies loan assets and provisions by regulatory risk tier.' },
  { title: 'Summarized Portfolio At Risk Report', route: '/reports/loan/SummarizedPortfolioAtRisk', desc: 'High-level PAR summary across overdue bands.' },
  { title: 'Transaction Report', route: '/reports/loan/Transaction', desc: 'Detailed loan-related transaction activity log.' },
  { title: 'Written Off Loan Report', route: '/reports/loan/WrittenOffLoan', desc: 'Lists loans written off with original and recovered amounts.' },
  { title: 'Credit Reference Bureau Export', route: '/reports/loan/CrbExport', desc: 'Generates checksummed CRB snapshots and CSV exports.' },
];

export default function LoanReportsHub() {
  return <ReportCategoryHub title="Loan Reports" reports={reports} />;
}
