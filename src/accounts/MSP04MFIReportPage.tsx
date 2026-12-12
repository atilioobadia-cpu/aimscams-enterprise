import ReportPage from './ReportPage';
export default function Msp04MfiReportPage() {
  return <ReportPage title="MSP04 MFI Report" filters={[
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

