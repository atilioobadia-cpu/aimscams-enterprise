import ReportPage from './ReportPage';
export default function Msp07ReportPage() {
  return <ReportPage title="MSP07 Report" resultMessage="MSP07 Report requires a dedicated regulatory backend. No data available." filters={[
        "End Date",
    "Submit",
    "Clear"
  ]} columns={[
    "No data available"
  ]} />;
}

