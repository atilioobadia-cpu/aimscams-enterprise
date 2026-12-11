import ReportPage from './ReportPage';
export default function Msp08ReportPage() {
  return <ReportPage title="MSP08 Report" filters={[
    "`Save`",
    "`Saved Reports`",
    "End Date",
    "Submit",
    "Clear"
  ]} columns={[
    "No data available"
  ]} />;
}

