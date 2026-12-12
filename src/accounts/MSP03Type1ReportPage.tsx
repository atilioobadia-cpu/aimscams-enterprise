import ReportPage from './ReportPage';
export default function Msp03Type1ReportPage() {
  return <ReportPage title="MSP03 Type1 Report" filters={[
    "`Save`",
    "`Saved Reports`",
    "End Date",
    "Submit",
    "Clear"
  ]} columns={[
    "No data available"
  ]} />;
}

