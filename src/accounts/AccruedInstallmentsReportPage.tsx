import ReportPage from './ReportPage';
export default function AccruedInstallmentsReportPage() {
  return <ReportPage title="Accrued Installments Report" resultMessage="No Accrued Installments Report data found." filters={[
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
    "Loan Number",
    "Account Number",
    "Membership Policy",
    "Client Name",
    "Branch",
    "Number Of Dependents",
    "Person With Disability",
    "Impairment Type",
    "Group",
    "Due On",
    "Loan Product",
    "Accrual Type",
    "Principal Amount",
    "Interest Amount",
    "Accrued Interest Amount",
    "Paid Accrued Interest Amount",
    "Outstanding Accrued Interest Amount"
  ]} />;
}

