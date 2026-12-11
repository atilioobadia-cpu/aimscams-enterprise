import ReportPage from './ReportPage';
export default function LoanAgingReportPage() {
  return <ReportPage title="Loan Aging Report" filters={[
    "End Date",
    "Loan Officer",
    "Product Name",
    "Branch",
    "Group",
    "Region",
    "Submit",
    "Clear"
  ]} columns={[
    "Client Name",
    "Account Number",
    "Member Type",
    "Group",
    "Membership Policy",
    "Creation Date",
    "Disbursement Date",
    "Expiry Date",
    "Gender",
    "Age",
    "Branch",
    "No Of Dependent",
    "Is Person With Disability",
    "Impairment Type",
    "Loan Officer",
    "Tenure Type",
    "Tenure",
    "Overdue Days",
    "LOAN PRINCIPAL- Total Loan Disbursed (Principal Amount)",
    "LOAN PRINCIPAL- Total Outstanding Amount",
    "LOAN PRINCIPAL- Total Installment Amount Due",
    "LOAN PRINCIPAL- Repayments Installments Paid",
    "Performing",
    "Watch",
    "Substandard",
    "Doubtful",
    "Loss",
    "Total"
  ]} />;
}

