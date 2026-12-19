import ReportPage from './ReportPage';
export default function Msp08ReportPage() {
  return <ReportPage title="MSP08 Report" resultMessage="MSP08 Report requires a dedicated regulatory backend. No data available." filters={[
        "End Date",
    "Submit",
    "Clear"
  ]} columns={[
    "No data available"
  ]} />;
}

