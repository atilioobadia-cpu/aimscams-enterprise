import ReportPage from './ReportPage';
export default function AllLoanReportPage() {
  return <ReportPage title="All Loan Report" filters={[
    "Date range",
    "Start date",
    "End date",
    "Branch",
    "Group",
    "Region",
    "Loan Officer",
    "Product Name",
    "Submit",
    "Clear"
  ]} columns={[
    "Account Number",
    "Client Reference ID",
    "Client Name",
    "Phone Number",
    "National ID Number",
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
    "Tenure",
    "Tenure Type",
    "Loan Status",
    "Creation Date",
    "Disbursement Date",
    "Expiry Date",
    "Total Principal Amount",
    "Total Interest Amount",
    "Outstanding Principal",
    "Outstanding Interest",
    "Outstanding Fees",
    "Outstanding Penalty",
    "Total Outstanding Amount",
    "Total In Arrears"
  ]} />;
}

