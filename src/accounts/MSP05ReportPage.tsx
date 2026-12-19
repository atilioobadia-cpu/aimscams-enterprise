import ReportPage from './ReportPage';
export default function Msp05ReportPage() {
  return <ReportPage title="MSP05 Report" resultMessage="MSP05 Report requires a dedicated regulatory backend. No data available." filters={[
        "End Date",
    "Submit",
    "Clear"
  ]} columns={[
    "No data available"
  ]} />;
}

