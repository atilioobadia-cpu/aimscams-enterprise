import ReportPage from './ReportPage';
export default function TransactionReportPage() {
  return <ReportPage title="Transaction Report" dataEndpoint="/api/reports/transaction" filterOptionsEndpoint="/api/reports/loan-filter-options" resultMessage="No transaction data available for the selected criteria." filters={[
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
    ClientName: 'clientName',
    AccountNumber: 'accountNumber',
    TransactionNumber: 'transactionNumber',
    Type: 'transactionType',
    TransactionAmount: 'amountMinorUnits',
    TransactionDate: 'transactionDate',
  }}
  filterFields={{ 'Branch': 'branchId', 'Group': 'groupId', 'Region': 'region' }}
  />;
}

