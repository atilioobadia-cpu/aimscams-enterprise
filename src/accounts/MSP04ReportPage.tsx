import ReportPage from './ReportPage';
export default function Msp04ReportPage() {
  return <ReportPage title="MSP04 Report" filters={[
    "`Save`",
    "`Saved Reports`",
    "End Date",
    "Submit",
    "Clear"
  ]} columns={[
    "No data available"
  ]} />;
}

