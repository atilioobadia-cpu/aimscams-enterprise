import ReportPage from './ReportPage';
export default function AssetsReportPage() {
  return <ReportPage
    title="Assets Report"
    dataEndpoint="/api/accounting/fixed-assets"
    filters={['From date', 'To date', 'Status']}
    filterFields={{ Status: 'status' }}
    dateField="purchaseDate"
    columns={['Asset number', 'Asset name', 'Asset type', 'Status', 'Purchase date', 'Entry date', 'Asset value', 'Increase in value', 'Accumulated depreciation', 'Fair / book value', 'Supplier name']}
    columnFields={{
      'Asset number': 'assetNumber',
      'Asset name': 'name',
      'Asset type': 'assetType',
      Status: 'status',
      'Purchase date': 'purchaseDate',
      'Entry date': 'entryDate',
      'Asset value': 'assetValueMinorUnits',
      'Increase in value': 'increaseInValueMinorUnits',
      'Accumulated depreciation': 'accumulatedDepreciationMinorUnits',
      'Fair / book value': 'fairBookValueMinorUnits',
      'Supplier name': 'supplierName',
    }}
    resultMessage="No fixed assets match the selected criteria."
  />;
}

