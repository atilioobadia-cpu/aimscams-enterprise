import ReportPage from './ReportPage';
export default function TransactionReportPage() {
  return <ReportPage title="Transaction Report" filters={[
    "Date range",
    "Start date",
    "End date",
    "Branch",
    "Group",
    "Region",
    "Submit",
    "Clear"
  ]} columns={[
    "MemberId",
    "MembershipPolicy",
    "ClientName",
    "Group",
    "AccountNumber",
    "ProductType",
    "Branch",
    "No Of Dependent",
    "Person With Disability",
    "Impairment Type",
    "TransactionNumber",
    "Type",
    "TransactionAmount",
    "DR/CR",
    "TransactionDate",
    "TransactionTime",
    "ChequeNumber",
    "ReceiptNumber",
    "TransactionReferenceCode",
    "PhoneNumber"
  ]} />;
}

