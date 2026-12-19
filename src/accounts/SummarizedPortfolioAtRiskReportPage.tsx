import ReportPage from './ReportPage';
export default function SummarizedPortfolioAtRiskReportPage() {
  return <ReportPage title="Summarized Portfolio At Risk Report" dataEndpoint="/api/reports/summarized-portfolio-at-risk" filterOptionsEndpoint="/api/reports/loan-filter-options" resultMessage="No portfolio at risk data available for the selected criteria." filters={[
    "End Date",
    "Branch",
    "Region",
    "Loan Officer",
    "Product Name",
    "Submit",
    "Clear"
  ]} columns={[
    "Branch",
    "Loan Officer",
    "Membership Policy",
    "No Of Dependent",
    "Person With Disability",
    "Impairment Type",
    "Active Borrowers",
    "Active Loans",
    "Overdue Loans",
    "Outstanding Principal",
    "Overdue Principal",
    "Outstanding Interest",
    "Overdue Interest",
    "Outstanding Fees",
    "Overdue Fees",
    "Outstanding Penalty",
    "Overdue Penalty",
    "Total Outstanding",
    "Total Overdue",
    "Portfolio at Risk %"
  ]}
  columnFields={{
    'Account Number': 'accountNumber',
    'Client Name': 'memberName',
    'Loan Product': 'productName',
    Status: 'status',
    'Loan Amount': 'loanAmount',
    'Outstanding balance': 'balance',
    'Overdue days': 'overdueDays',
    'Created date': 'createdAt',
  }}
  />;
}

