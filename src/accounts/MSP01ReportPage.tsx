import ReportPage from './ReportPage';
export default function Msp01ReportPage() {
  return <ReportPage title="MSP01 Report" filters={[
    "`Save`",
    "`Saved Reports`",
    "End Date",
    "Submit",
    "Clear"
  ]} columns={[
    "No data available"
  ]} />;
}

