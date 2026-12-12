import ReportPage from './ReportPage';
export default function Msp11ReportPage() {
  return <ReportPage title="MSP11 Report" filters={[
    "`Save`",
    "`Saved Reports`",
    "End Date",
    "`Edit`",
    "Submit",
    "Clear"
  ]} columns={[
    "No data available"
  ]} />;
}

