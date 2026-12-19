import ReportPage from './ReportPage';
export default function Msp10ReportPage() {
  return <ReportPage title="MSP10 Report" resultMessage="MSP10 Report requires a dedicated regulatory backend. No data available." filters={[
        "End Date",
    "Submit",
    "Clear"
  ]} columns={[
    "No data available"
  ]} />;
}

