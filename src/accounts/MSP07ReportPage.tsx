import ReportPage from './ReportPage';
export default function Msp07ReportPage() {
  return <ReportPage title="MSP07 Report" filters={[
    "`Save`",
    "`Saved Reports`",
    "End Date",
    "Submit",
    "Clear"
  ]} columns={[
    "No data available"
  ]} />;
}

