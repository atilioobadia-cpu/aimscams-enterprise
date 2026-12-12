import ReportPage from './ReportPage';
export default function Msp09ReportPage() {
  return <ReportPage title="MSP09 Report" filters={[
    "`Save`",
    "`Saved Reports`",
    "End Date",
    "Submit",
    "Clear"
  ]} columns={[
    "No data available"
  ]} />;
}

