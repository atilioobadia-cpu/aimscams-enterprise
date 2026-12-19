import ReportPage from './ReportPage';
export default function Msp06ReportPage() {
  return <ReportPage title="MSP06 Report" resultMessage="MSP06 Report requires a dedicated regulatory backend. No data available." filters={[
        "End Date",
    "Submit",
    "Clear"
  ]} columns={[
    "No data available"
  ]} />;
}

