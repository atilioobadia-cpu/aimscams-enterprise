import ReportPage from './ReportPage';
export default function Msp09MfiReportPage() {
  return <ReportPage title="MSP09 MFI Report" resultMessage="MSP09 MFI Report requires a dedicated regulatory backend. No data available." filters={[
        "Year",
    "Quarter",
    "Submit",
    "Clear"
  ]} columns={[
    "No data available"
  ]} />;
}

