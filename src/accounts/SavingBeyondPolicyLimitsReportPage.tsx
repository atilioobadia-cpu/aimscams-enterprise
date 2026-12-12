import ReportPage from './ReportPage';
export default function SavingBeyondPolicyLimitsReportPage() {
  return <ReportPage title="Saving Beyond Policy Limits Report" filters={[
    "Date range",
    "Start date",
    "End date",
    "Branch",
    "Region",
    "Submit",
    "Clear"
  ]} columns={[
    "Member Name",
    "Product Name",
    "Branch",
    "No Of Dependent",
    "Person With Disability",
    "Impairment Type",
    "Amount",
    "Transaction Date",
    "Transaction Time",
    "Transaction Type"
  ]} />;
}

