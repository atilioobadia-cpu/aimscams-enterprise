import ReportPage from './ReportPage';
const savingsReportLookups = [
  { endpoint: '/api/clients', recordIdField: 'clientId', lookupIdField: 'id', valueField: 'fullName', outputField: 'clientName' },
  { endpoint: '/api/settings/savings-products', recordIdField: 'productId', lookupIdField: 'id', valueField: 'name', outputField: 'productName' },
];

export default function SavingBeyondPolicyLimitsReportPage() {
  return <ReportPage title="Saving Beyond Policy Limits Report" dataEndpoint="/api/access/savings-accounts" resultMessage="No savings beyond policy limits data available for the selected criteria." filters={[
    "Date range",
    "Start date",
    "End date",
    "Branch",
    "Region",
    "Submit",
    "Clear"
  ]} columns={[
    "Member Name",
    "Product Name",
    "Branch",
    "No Of Dependent",
    "Person With Disability",
    "Impairment Type",
    "Amount",
    "Transaction Date",
    "Transaction Time",
    "Transaction Type"
  ]} 
  columnFields={{
    'Member Name': 'clientName',
    'Product Name': 'productName',
    'Branch': 'branch',
    'Amount': 'balanceMinorUnits',
  }}
  filterFields={{ Branch: 'branchId', Region: 'region' }}
  relatedLookups={savingsReportLookups}
  />;
}

