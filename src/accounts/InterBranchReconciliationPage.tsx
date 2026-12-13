import ReportPage from './ReportPage';
export default function InterBranchReconciliationPage() {
  return <ReportPage title="Inter-Branch Reconciliation" filters={[
    "Branch",
    "Submit",
    "Clear"
  ]} columns={[
    "Transaction ID",
    "Source Branch",
    "Target Branch",
    "Amount",
    "Status",
    "Posted Date"
  ]} dataEndpoint="/api/accounting/inter-branch-reconciliation" />;
}
