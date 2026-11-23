import ReportPage from './ReportPage';
export default function SavingReportPage() {
  return <ReportPage title="Saving Report" filters={[
    "Date range",
    "Start date",
    "End date",
    "Manager",
    "Product",
    "Product Type",
    "Branch",
    "Region",
    "Submit",
    "Clear"
  ]} columns={[
    "MemberId",
    "AccountNumber",
    "Branch",
    "No Of Dependent",
    "Person With Disability",
    "Impairment Type",
    "ClientName",
    "Gender",
    "ReferenceId",
    "MemberType",
    "Manager",
    "ProductName",
    "TransactionsCount",
    "OpeningBalance",
    "Debit",
    "Credit",
    "ClosingBalance",
    "ReservedBalance"
  ]} />;
}

