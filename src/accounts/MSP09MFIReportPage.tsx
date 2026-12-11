import ReportPage from './ReportPage';
export default function Msp09MfiReportPage() {
  return <ReportPage title="MSP09 MFI Report" filters={[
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

