import ReportPage from './ReportPage';
export default function Msp10ReportPage() {
  return <ReportPage title="MSP10 Report" filters={[
    "`Save`",
    "`Saved Reports`",
    "End Date",
    "Submit",
    "Clear"
  ]} columns={[
    "No data available"
  ]} />;
}

