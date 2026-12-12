import ReportPage from './ReportPage';
export default function LoanOfficerIncomeReportPage() {
  return <ReportPage title="Loan Officer Income Report" filters={[
    "Loan Officer",
    "Product Name",
    "Branch",
    "Region",
    "Submit",
    "Clear"
  ]} columns={[
    "Branch",
    "No Of Dependent",
    "Person With Disability",
    "Impairment Type",
    "Loan Officer",
    "Ledger Name",
    "Account Code",
    "Membership Policy",
    "Income"
  ]} />;
}

