import ReportPage from './ReportPage';
export default function RiskClassificationOfAssetsReportPage() {
  return <ReportPage title="Risk Classification of Assets" dataEndpoint="/api/reports/risk-classification-of-assets" filterOptionsEndpoint="/api/reports/loan-filter-options" resultMessage="No risk classification data available for the selected criteria." filters={[
    "Branch",
    "End Date",
    "Product Name",
    "Submit",
    "Clear"
  ]} columns={[
    "Client Name",
    "Client Reference ID",
    "Membership Policy",
    "National ID Number",
    "Branch",
    "No Of Dependent",
    "Person With Disability",
    "Impairment Type",
    "Phone Number",
    "Account Number",
    "Loan Product",
    "Loan Status",
    "Tenure",
    "Tenure Type",
    "Disbursement Date",
    "Expiry Date",
    "Repaid Principal",
    "Outstanding Principal",
    "Amount In Arrears",
    "Days In Arrears",
    "Interest Rate",
    "Interest Rate Calculation Method",
    "Performance",
    "Rescheduled Loan"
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

