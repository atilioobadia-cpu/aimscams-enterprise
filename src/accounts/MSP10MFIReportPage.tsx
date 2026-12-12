import ReportPage from './ReportPage';
export default function Msp10MfiReportPage() {
  return <ReportPage title="MSP10 MFI Report" filters={[
    "`Save`",
    "`Saved Reports`",
    "Year",
    "Quarter",
    "Submit",
    "Clear"
  ]} columns={[
    "No data available"
  ]} />;
}

