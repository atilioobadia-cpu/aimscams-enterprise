import ReportPage from './ReportPage';
export default function Msp11ReportPage() {
  return <ReportPage title="MSP11 Report" resultMessage="MSP11 Report requires a dedicated regulatory backend. No data available." filters={[
        "End Date",
    "`Edit`",
    "Submit",
    "Clear"
  ]} columns={[
    "No data available"
  ]} />;
}

