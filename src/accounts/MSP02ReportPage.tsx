import ReportPage from './ReportPage';
export default function Msp02ReportPage() {
  return <ReportPage title="MSP02 Report" resultMessage="MSP02 Report requires a dedicated regulatory backend. No data available." filters={[
        "End Date",
    "Submit",
    "Clear"
  ]} columns={[
    "No data available"
  ]} />;
}

