import ReportPage from './ReportPage';
export default function LoanDisbursementReportPage() {
  return <ReportPage title="Loan Disbursement Report" dataEndpoint="/api/reports/loan-disbursement" filterOptionsEndpoint="/api/reports/loan-filter-options" dateField="createdAt" resultMessage="No loan disbursement data available for the selected criteria." filters={[
    "Date range",
    "Start date",
    "End date",
    "Loan Officer",
    "Product Name",
    "Branch",
    "Group",
    "Region",
    "Submit",
    "Clear"
  ]} columns={[
    "Disbursement Date",
    "Transaction Number",
    "Account Number",
    "Client Name",
    "Reference ID",
    "National ID Number",
    "Date of Birth",
    "Gender",
    "Branch",
    "No Of Dependent",
    "Person With Disability",
    "Impairment Type",
    "Loan Product",
    "Loan Officer",
    "Member Type",
    "Membership Policy",
    "Tenure Type",
    "Tenure",
    "Total Loan Amount",
    "Charges",
    "Total Disbursement Amount",
    "Total Interest",
    "Group",
    "Region",
    "Debt Capacity",
    "Description"
  ]} />;
}

