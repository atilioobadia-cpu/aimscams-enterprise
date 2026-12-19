import ReportPage from './ReportPage';
export default function Msp04ReportPage() {
  return <ReportPage title="MSP04 Report" resultMessage="MSP04 Report requires a dedicated regulatory backend. No data available." filters={[
        "End Date",
    "Submit",
    "Clear"
  ]} columns={[
    "No data available"
  ]} />;
}

