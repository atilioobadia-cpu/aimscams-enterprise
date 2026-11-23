import ReportPage from './ReportPage';
export default function TrialBalanceReportPage() {
  return <ReportPage title="Trial Balance Report" filters={['Filter by Date Range', 'Filter by Posting date']} hasPostingDateFilter />;
}