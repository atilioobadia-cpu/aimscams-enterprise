import ReportPage from './ReportPage';
export default function LoanInsuranceReportPage() {
  return <ReportPage title="Loan Insurance Report" filters={[
    "Date range",
    "Start date",
    "End date",
    "Branch",
    "Region",
    "Group",
    "Product Name",
    "Submit",
    "Clear"
  ]} columns={[
    "Member Name",
    "Disbursement Date",
    "Membership Policy",
    "Group",
    "Reference Id",
    "Loan Product",
    "Branch",
    "No Of Dependent",
    "Person With Disability",
    "Impairment Type",
    "Loan Amount",
    "Status",
    "Tenure Type",
    "Tenure",
    "Insurance Premium",
    "Reference Number",
    "Service Provider"
  ]} />;
}

