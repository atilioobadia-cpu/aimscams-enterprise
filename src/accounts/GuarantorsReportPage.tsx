import ReportPage from './ReportPage';
export default function GuarantorsReportPage() {
  return <ReportPage title="Guarantors Report" filters={[
    "Date range",
    "Start date",
    "End date",
    "Loan Status",
    "Branch",
    "Loan Officer",
    "Product Name",
    "Guarantor",
    "Submit",
    "Clear"
  ]} columns={[
    "Guarantor Name",
    "Guarantor Member Id",
    "Membership Policy",
    "Number Of Dependents",
    "Person With Disability",
    "Impairment Type",
    "Borrower Name(s)",
    "Borrower Reference ID",
    "Loan Account Number(s)",
    "Loan Amount",
    "Outstanding Balance",
    "Loan Status",
    "Loan Officer",
    "Loan Product",
    "Saving Balance",
    "Share Capital",
    "Total Amount Guaranteed"
  ]} dataEndpoint="/api/reports/guarantor-exposure" />;
}

