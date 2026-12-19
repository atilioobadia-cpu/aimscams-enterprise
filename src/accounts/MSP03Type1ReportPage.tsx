import ReportPage from './ReportPage';
export default function Msp03Type1ReportPage() {
  return <ReportPage title="MSP03 Type1 Report" resultMessage="MSP03 Type1 Report requires a dedicated regulatory backend. No data available." filters={[
        "End Date",
    "Submit",
    "Clear"
  ]} columns={[
    "No data available"
  ]} />;
}

