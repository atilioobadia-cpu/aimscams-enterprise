import ReportPage from './ReportPage';
export default function Msp05MfiReportPage() {
  return <ReportPage title="MSP05 MFI Report" filters={[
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

