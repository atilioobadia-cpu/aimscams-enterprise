import ReportPage from './ReportPage';
export default function LoanOutstandingReportPage() {
  return <ReportPage title="Loan Outstanding Report" filters={[
    "End Date",
    "Loan Officer",
    "Product Name",
    "Branch",
    "Group",
    "Region",
    "Submit",
    "Clear"
  ]} columns={[
    "Loan Number",
    "Account Number",
    "Client Name",
    "Reference ID",
    "Member ID",
    "Membership Policy",
    "Phone Number",
    "National ID Number",
    "Branch",
    "No Of Dependent",
    "Person With Disability",
    "Impairment Type",
    "Group",
    "Tenure Type",
    "Tenure",
    "Disbursement Date",
    "Expiry Date",
    "Loan Officer",
    "Loan Product",
    "Member Type",
    "Principal Amount",
    "Opening Balance",
    "Interest Amount",
    "Charges",
    "Total Repaid Principal Amount",
    "Total Repaid Interest Amount",
    "Total Repaid Charges",
    "Total Outstanding Principal Amount",
    "Total Outstanding Interest Amount",
    "Total Outstanding Charges",
    "Total Outstanding Amount",
    "Total In Arrears"
  ]} />;
}

