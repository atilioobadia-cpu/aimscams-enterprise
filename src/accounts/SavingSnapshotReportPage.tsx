import ReportPage from './ReportPage';

const savingsSnapshotLookups = [
  { endpoint: '/api/clients', recordIdField: 'clientId', lookupIdField: 'id', valueField: 'fullName', outputField: 'clientName' },
  { endpoint: '/api/settings/savings-products', recordIdField: 'productId', lookupIdField: 'id', valueField: 'name', outputField: 'productName' },
];

export default function SavingSnapshotReportPage() {
  return <ReportPage title="Saving Snapshot Report" dataEndpoint="/api/access/savings-accounts" filterOptionsEndpoint="/api/reports/savings-filter-options" resultMessage="No savings snapshot data available for the selected criteria." filters={[
    "Product Name",
    "Manager",
    "Branch",
    "End Date",
    "Saving Product Type",
    "Group",
    "Region",
    "Submit",
    "Clear"
  ]} columns={[
    "Member ID",
    "Reference ID",
    "Account Number",
    "Account Name",
    "Saving Product Type",
    "Branch",
    "No Of Dependent",
    "Person With Disability",
    "Impairment Type",
    "Client Name",
    "Group",
    "Gender",
    "Product Name",
    "Member Type",
    "Manager",
    "Total Opening Balance",
    "Available Balance",
    "Reserved Balance",
    "Total Balance"
  ]}
  columnFields={{
    'Member ID': 'memberId',
    'Reference ID': 'referenceId',
    'Account Number': 'accountNumber',
    'Account Name': 'accountName',
    'Saving Product Type': 'type',
    'Client Name': 'clientName',
    'Product Name': 'productName',
    'Available Balance': 'balanceMinorUnits',
    'Reserved Balance': 'blockedAmountMinorUnits',
    'Total Balance': 'balanceMinorUnits',
  }}
  filterFields={{
    'Product Name': 'productName',
    Manager: 'manager',
    Branch: 'branch',
    'Saving Product Type': 'type',
    Group: 'group',
    Region: 'region',
  }}
  relatedLookups={savingsSnapshotLookups}
  />;
}

