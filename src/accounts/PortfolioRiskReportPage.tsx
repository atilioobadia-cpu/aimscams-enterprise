import ReportPage from './ReportPage';
export default function PortfolioRiskReportPage() {
  return <ReportPage title="Portfolio Risk Report" dataEndpoint="/api/reports/portfolio-risk" filterOptionsEndpoint="/api/reports/loan-filter-options" resultMessage="No portfolio risk data available for the selected criteria." filters={[
    "End Date",
    "Branch",
    "Group",
    "Region",
    "Loan Officer",
    "Product Name",
    "Submit",
    "Clear"
  ]} columns={[
    "Account Number",
    "Client Name",
    "Membership Policy",
    "Group",
    "Branch",
    "No Of Dependent",
    "Person With Disability",
    "Impairment Type",
    "Last Repayment Date",
    "Loan Officer Name",
    "Loan Amount",
    "Outstanding Principal",
    "Portfolio At Risk(PAR)",
    "Principal In Arrears",
    "Interest In Arrears",
    "Total In Arrears",
    "Arrears Rate(%)",
    "Risk(%)",
    "Last Repayment Amount"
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

