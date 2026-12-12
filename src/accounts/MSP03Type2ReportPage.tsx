import ReportPage from './ReportPage';
export default function Msp03Type2ReportPage() {
  return <ReportPage title="MSP03 Type2 Report" filters={[
    "`Save`",
    "`Saved Reports`",
    "End Date",
    "Submit",
    "Clear"
  ]} columns={[
    "No data available"
  ]} />;
}

