import ReportPage from './ReportPage';
export default function Msp04MfiReportPage() {
  return <ReportPage title="MSP04 MFI Report" resultMessage="MSP04 MFI Report requires a dedicated regulatory backend. No data available." filters={[
        "Year",
    "Quarter",
    "Submit",
    "Clear"
  ]} columns={[
    "No data available"
  ]} />;
}

