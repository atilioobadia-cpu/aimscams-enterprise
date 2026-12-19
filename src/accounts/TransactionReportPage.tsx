import ReportPage from './ReportPage';
export default function TransactionReportPage() {
  return <ReportPage title="Transaction Report" dataEndpoint="/api/access/loan-accounts" resultMessage="No transaction data available for the selected criteria." filters={[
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
  ]}
  columnFields={{
    'Account Number': 'accountNumber',
    'Client Name': 'memberName',
    'Loan Product': 'productName',
    Status: 'status',
    'Loan Amount': 'loanAmount',
    'Outstanding balance': 'balance',
    'Overdue days': 'overdueDays',
    'Created date': 'createdAt',
  }}
  />;
}

