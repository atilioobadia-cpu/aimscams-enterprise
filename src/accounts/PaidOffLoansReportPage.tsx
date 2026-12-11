import ReportPage from './ReportPage';
export default function PaidOffLoansReportPage() {
  return <ReportPage title="Paid Off Loans Report" filters={[
    "Date range",
    "Start date",
    "End date",
    "Loan Officer",
    "Product Name",
    "Branch",
    "Region",
    "Group",
    "Submit",
    "Clear"
  ]} columns={[
    "Account Number",
    "Loan Product",
    "Name",
    "Group",
    "Membership Policy",
    "Reference Number",
    "Branch",
    "No Of Dependent",
    "Person With Disability",
    "Impairment Type",
    "Loan Officer",
    "Loan Amount",
    "Total Interest",
    "Paid Off Date",
    "Loan Disbursmente Date",
    "Expiry Date",
    "Principal Amount Paid",
    "Interest Amount Paid",
    "Total Paid"
  ]} />;
}

