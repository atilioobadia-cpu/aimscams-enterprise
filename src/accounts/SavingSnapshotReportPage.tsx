import ReportPage from './ReportPage';
export default function SavingSnapshotReportPage() {
  return <ReportPage title="Saving Snapshot Report" dataEndpoint="/api/access/savings-accounts" resultMessage="No savings snapshot data available for the selected criteria." filters={[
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
    "MemberId",
    "ReferenceId",
    "AccountNumber",
    "AccountName",
    "SavingProductType",
    "Branch",
    "No Of Dependent",
    "Person With Disability",
    "Impairment Type",
    "ClientName",
    "Group",
    "Gender",
    "ProductName",
    "MemberType",
    "Manager",
    "TotalOpeningBalance",
    "AvailableBalance",
    "ReservedBalance",
    "TotalBalance"
  ]} 
  columnFields={{
    AccountNumber: 'accountNumber',
    AccountName: 'accountName',
    ClientName: 'clientName',
    ProductName: 'productName',
    AvailableBalance: 'balanceMinorUnits',
    ReservedBalance: 'blockedAmountMinorUnits',
  }}
  filterFields={{ 'Product Name': 'productName' }}
  />;
}

