import ReportPage from './ReportPage';
export default function Msp05ReportPage() {
  return <ReportPage title="MSP05 Report" filters={[
    "`Save`",
    "`Saved Reports`",
    "End Date",
    "Submit",
    "Clear"
  ]} columns={[
    "No data available"
  ]} />;
}

