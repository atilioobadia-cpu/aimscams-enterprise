import ReportPage from './ReportPage';
export default function Msp02ReportPage() {
  return <ReportPage title="MSP02 Report" filters={[
    "`Save`",
    "`Saved Reports`",
    "End Date",
    "Submit",
    "Clear"
  ]} columns={[
    "No data available"
  ]} />;
}

