import ReportPage from './ReportPage';
export default function DailyTransactionReportPage() {
  return <ReportPage title="Daily Transaction Report" dataEndpoint="/api/reports/transaction" resultMessage="No daily transaction data available for the selected criteria." filters={[
    "Date range",
    "Start date",
    "End date",
    "Group",
    "Region",
    "Branch",
    "Submit",
    "Clear"
  ]} columns={[
    "Region",
    "Branch",
    "Member Id",
    "Teller Name",
    "Client Name",
    "Group",
    "Account Number",
    "Account Type",
    "Product Name",
    "Origin",
    "Comment",
    "Transaction Number",
    "Type",
    "Transaction Amount",
    "DR/CR",
    "Transaction Date",
    "Transaction Time",
    "Cheque Number",
    "Receipt Number",
    "Transaction Reference Code",
    "Phone Number",
    "External ID"
  ]} 
  columnFields={{
    Region: 'region',
    Branch: 'branch',
    'Member Id': 'memberId',
    'Client Name': 'clientName',
    Group: 'group',
    'Account Number': 'accountNumber',
    'Account Type': 'accountType',
    'Product Name': 'productName',
    Origin: 'origin',
    Comment: 'comment',
    'Transaction Number': 'transactionNumber',
    Type: 'type',
    'Transaction Amount': 'amountMinorUnits',
    'DR/CR': 'drCr',
    'Transaction Date': 'transactionDate',
    'Transaction Time': 'transactionTime',
    'Transaction Reference Code': 'transactionReferenceCode',
    'Phone Number': 'phoneNumber',
    'External ID': 'externalId',
  }}
  filterFields={{ Branch: 'branchId', Group: 'groupId', Region: 'region' }}
  />;
}

