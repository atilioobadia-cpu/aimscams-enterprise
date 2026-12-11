import ReportPage from './ReportPage';
export default function Msp06ReportPage() {
  return <ReportPage title="MSP06 Report" filters={[
    "`Save`",
    "`Saved Reports`",
    "End Date",
    "Submit",
    "Clear"
  ]} columns={[
    "No data available"
  ]} />;
}

