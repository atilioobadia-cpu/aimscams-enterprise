import ReportPage from './ReportPage';
export default function LoanArrearsReportPage() {
  return <ReportPage title="Loan Arrears Report" filters={[
    "End Date",
    "Loan Officer",
    "Product Name",
    "Branch",
    "Group",
    "Region",
    "Submit",
    "Clear"
  ]} columns={[
    "Loan Officer Name",
    "Account Number",
    "Client Reference ID",
    "Membership Policy",
    "Client Name",
    "Group",
    "Phone Number",
    "Branch",
    "No Of Dependent",
    "Person With Disability",
    "Impairment Type",
    "Loan Product",
    "National ID Number",
    "Loan Disbursment Date",
    "Loan Expire Date",
    "Loan Amount",
    "Outstanding Principal",
    "Outstanding Interest",
    "Outstanding Charges",
    "Principal In Arrears",
    "Interest In Arrears",
    "Charge In Arrears",
    "Penalty In Arrears",
    "Total In Arrears",
    "Principal In Arrears %",
    "Days In Arrears"
  ]} />;
}

