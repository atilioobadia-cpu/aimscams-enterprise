import ReportPage from './ReportPage';
export default function Msp01ReportPage() {
  return <ReportPage title="MSP01 Report" resultMessage="MSP01 Report requires a dedicated regulatory backend. No data available." filters={[
    "End Date",
    "Submit",
    "Clear"
  ]} columns={[
    "No data available"
  ]} />;
}

