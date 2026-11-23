import ReportPage from './ReportPage';
export default function PendingLoanApplicationsReportPage() {
  return <ReportPage title="Pending Loan Applications" filters={[
    "Loan Officer",
    "Loan Application Stage",
    "Branch",
    "Region",
    "Product Name",
    "Submit",
    "Clear"
  ]} columns={[
    "Creation Date",
    "Application Id",
    "Member",
    "Reference Id",
    "Membership Policy",
    "No Of Dependent",
    "Person With Disability",
    "Impairment Type",
    "Phone Number",
    "Group Name",
    "Branch",
    "Loan Product",
    "Requested Amount",
    "Loan Officer",
    "Assigned To",
    "Application Status",
    "Loan Status",
    "Loan Application Stage Type",
    "Debt Capacity",
    "Description"
  ]} />;
}

