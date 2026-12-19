import ReportPage from './ReportPage';
export default function Msp01ReportPage() {
  return <ReportPage title="MSP01 Report" dataEndpoint="/api/reports/msp01" asOfDateParam="asOfDate" resultMessage="No MSP01 Report data found." filters={[
    "End Date",
    "Submit",
    "Clear"
  ]} columns={[
    "Item Name",
    "Month To Date",
    "Previous Month"
  ]}
  columnFields={{
    'Item Name': 'itemName',
    'Month To Date': 'monthToDateMinorUnits',
    'Previous Month': 'previousMonthMinorUnits',
  }}
  hidePagination
  />;
}

