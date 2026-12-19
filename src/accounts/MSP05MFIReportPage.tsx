import ReportPage from './ReportPage';
export default function Msp05MfiReportPage() {
  return <ReportPage title="MSP05 MFI Report" resultMessage="MSP05 MFI Report requires a dedicated regulatory backend. No data available." filters={[
        "Year",
    "Quarter",
    "Submit",
    "Clear"
  ]} columns={[
    "No data available"
  ]} />;
}

