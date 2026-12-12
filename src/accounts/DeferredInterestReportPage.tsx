import ReportPage from './ReportPage';
export default function DeferredInterestReportPage() {
  return <ReportPage title="Deferred Interest Report" filters={[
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
    "Loan Number",
    "Account Number",
    "Client Name",
    "Branch",
    "Number Of Dependents",
    "Person With Disability",
    "Impairment Type",
    "Group",
    "Tenure Type",
    "Tenure",
    "Loan Officer",
    "Loan Product",
    "Member Type",
    "Membership Policy",
    "Principal Amount",
    "Interest Amount",
    "Charges",
    "Total Repaid Principal Amount",
    "Total Repaid Interest Amount",
    "Accrued Interest Amount",
    "OutStanding Accrued Interest Amount",
    "Deferred Interest Amount",
    "Total Outstanding Principal Amount",
    "Total Outstanding Interest Amount",
    "Total Outstanding Charges"
  ]} />;
}

