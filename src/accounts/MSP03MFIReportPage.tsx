import ReportPage from './ReportPage';
export default function Msp03MfiReportPage() {
  return <ReportPage title="MSP03 MFI Report" filters={[
    "Year",
    "Quarter",
    "Submit",
    "Clear"
  ]} columns={[
    "No data available"
  ]} />;
}

