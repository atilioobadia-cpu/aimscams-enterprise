import ReportPage from './ReportPage';
export default function FeeStatusReportPage() {
  return <ReportPage title="Fee Status Report" dataEndpoint="/api/access/loan-accounts" resultMessage="No fee status data available for the selected criteria." filters={[
    "Date range",
    "Start date",
    "End date",
    "Branch",
    "Region",
    "Charge",
    "Status",
    "Loan Officer",
    "Product Name",
    "Client Manager",
    "Submit",
    "Clear"
  ]} columns={[
    "Member Name",
    "Reference ID",
    "Membership Policy",
    "Branch",
    "Number Of Dependents",
    "Person With Disability",
    "Impairment Type",
    "Loan Officer",
    "Client Manager",
    "Loan Product",
    "Fee Type",
    "Fee Amount",
    "Outstanding Fee",
    "Status",
    "Due Date",
    "Payment Date",
    "Overdue Days"
  ]} />;
}

