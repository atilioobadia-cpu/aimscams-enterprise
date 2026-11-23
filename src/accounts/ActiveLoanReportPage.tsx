import ReportPage from './ReportPage';
export default function ActiveLoanReportPage() {
  return <ReportPage title="Active Loan Report" filters={[
    "End Date",
    "Group",
    "Branch",
    "Region",
    "Loan Officer",
    "Product Name",
    "Submit",
    "Clear"
  ]} columns={[
    "Account Number",
    "Client Name",
    "Reference Number",
    "Loan Product",
    "Group",
    "Member Type",
    "Membership Policy",
    "Gender",
    "Age",
    "Branch",
    "Number Of Dependents",
    "Person With Disability",
    "Impairment Type",
    "Loan Officer",
    "Tenure Type",
    "Tenure",
    "Creation Date",
    "Disbursement Date",
    "Expiry Date",
    "Total Principal Amount",
    "Total Interest Amount",
    "DueDate",
    "Outstanding Charges",
    "Outstanding Principal",
    "Outstanding Interest",
    "Original Disbursed Amount",
    "Overdue Days"
  ]} />;
}

