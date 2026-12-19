import ReportPage from './ReportPage';
export default function Msp03Type2ReportPage() {
  return <ReportPage title="MSP03 Type2 Report" resultMessage="MSP03 Type2 Report requires a dedicated regulatory backend. No data available." filters={[
        "End Date",
    "Submit",
    "Clear"
  ]} columns={[
    "No data available"
  ]} />;
}

