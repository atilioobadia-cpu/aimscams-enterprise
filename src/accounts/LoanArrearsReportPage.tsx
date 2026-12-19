import ReportPage from './ReportPage';
const hasArrearsOrMissingSchedule = (record: Record<string, unknown>) =>
  Number(record.scheduledPrincipalAndInterestMinorUnits) > 0 || record.scheduleStatus === 'Missing';

export default function LoanArrearsReportPage() {
  return <ReportPage
    title="Loan Arrears Report"
    dataEndpoint="/api/access/loan-arrears" filterOptionsEndpoint="/api/reports/loan-filter-options"
    asOfDateParam="asOfDate"
    filters={["As of date", "Status", "Product name"]}
    columns={["Account number", "Client name", "Product name", "Status", "Schedule", "Loan amount", "Current balance", "Days past due", "Aging bucket", "Oldest overdue due date", "Overdue principal ()", "Overdue interest ()", "Scheduled principal + interest arrears ()", "Saved NPA threshold reached"]}
    columnFields={{
      'Account number': 'accountNumber',
      'Client name': 'memberName',
      'Product name': 'productName',
      Status: 'status',
      'Loan amount': 'loanAmount',
      'Current balance': 'balance',
      Schedule: 'scheduleStatus',
      'Days past due': 'overdueDays',
      'Aging bucket': 'agingBucket',
      'Oldest overdue due date': 'oldestUnpaidDueDate',
      'Overdue principal ()': 'overduePrincipalMinorUnits',
      'Overdue interest ()': 'overdueInterestMinorUnits',
      'Scheduled principal + interest arrears ()': 'scheduledPrincipalAndInterestMinorUnits',
      'Saved NPA threshold reached': 'npaThresholdReached',
    }}
    filterFields={{ Status: 'status', 'Product name': 'productName' }}
    recordPredicate={hasArrearsOrMissingSchedule}
  />;
}

