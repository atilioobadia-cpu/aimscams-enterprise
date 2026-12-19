import ReportPage from './ReportPage';
export default function Msp03MfiReportPage() {
  return <ReportPage title="MSP03 MFI Report" resultMessage="MSP03 MFI Report requires a dedicated regulatory backend. No data available." filters={[
    "Year",
    "Quarter",
    "Submit",
    "Clear"
  ]} columns={[
    "No data available"
  ]} />;
}

