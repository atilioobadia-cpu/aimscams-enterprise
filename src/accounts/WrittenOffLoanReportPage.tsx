import ReportPage from './ReportPage';
export default function WrittenOffLoanReportPage() {
  return <ReportPage title="Written Off Loan Report" filters={[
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
    "Region",
    "Branch",
    "No Of Dependent",
    "Person With Disability",
    "Impairment Type",
    "Loan Officer",
    "Client Name",
    "Membership Policy",
    "Reference Number",
    "Group",
    "Account Number",
    "Original Loan Amount",
    "Written Off Principal",
    "Written Off Interest",
    "Written Off Charges",
    "Amount Written Off",
    "Reason",
    "Write Off Date",
    "Write Off Initiator",
    "Recovered Amount From Written Off Principal"
  ]} />;
}

