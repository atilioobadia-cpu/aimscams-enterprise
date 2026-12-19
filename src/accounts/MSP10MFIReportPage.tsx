import ReportPage from './ReportPage';
export default function Msp10MfiReportPage() {
  return <ReportPage title="MSP10 MFI Report" resultMessage="MSP10 MFI Report requires a dedicated regulatory backend. No data available." filters={[
        "Year",
    "Quarter",
    "Submit",
    "Clear"
  ]} columns={[
    "No data available"
  ]} />;
}

