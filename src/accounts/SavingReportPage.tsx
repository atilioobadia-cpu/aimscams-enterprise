import ReportPage from './ReportPage';
const savingsReportLookups = [
  { endpoint: '/api/clients', recordIdField: 'clientId', lookupIdField: 'id', valueField: 'fullName', outputField: 'clientName' },
  { endpoint: '/api/settings/savings-products', recordIdField: 'productId', lookupIdField: 'id', valueField: 'name', outputField: 'productName' },
];

export default function SavingReportPage() {
  return <ReportPage
    title="Saving Report"
    filters={["Start date", "End date", "Status", "Product"]}
    columns={["Account number", "Account name", "Member", "Product", "Type", "Status", "Opened"]}
    dataEndpoint="/api/access/savings-accounts"
    dateField="createdAt"
    filterFields={{ Status: 'status', Product: 'productName' }}
    columnFields={{
      'Account number': 'accountNumber',
      'Account name': 'accountName',
      Member: 'clientName',
      Product: 'productName',
      Type: 'type',
      Status: 'status',
      Opened: 'createdAt',
    }}
    relatedLookups={savingsReportLookups}
    resultMessage="Savings account records are loaded from the connected account service. Balances and historical snapshots are not stored on the current account model."
  />;
}

