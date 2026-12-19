import ReportPage from './ReportPage';
export default function Msp09ReportPage() {
  return <ReportPage title="MSP09 Report" resultMessage="MSP09 Report requires a dedicated regulatory backend. No data available." filters={[
        "End Date",
    "Submit",
    "Clear"
  ]} columns={[
    "No data available"
  ]} />;
}

