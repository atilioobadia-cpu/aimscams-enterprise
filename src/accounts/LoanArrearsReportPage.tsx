import ReportPage from './ReportPage';
const hasArrearsOrMissingSchedule = (record: Record<string, unknown>) =>
  Number(record.scheduledPrincipalAndInterestMinorUnits) > 0 || record.scheduleStatus === 'Missing';

export default function LoanArrearsReportPage() {
  return <ReportPage
    title="Loan Arrears Report"
    dataEndpoint="/api/access/loan-arrears"
    asOfDateParam="asOfDate"
    filters={["As of date", "Status", "Product name"]}
    columns={["Account number", "Client name", "Product name", "Status", "Schedule", "Loan amount", "Current balance", "Days past due", "Aging bucket", "Oldest overdue due date", "Overdue principal (minor units)", "Overdue interest (minor units)", "Scheduled principal + interest arrears (minor units)", "Saved NPA threshold reached"]}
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
      'Overdue principal (minor units)': 'overduePrincipalMinorUnits',
      'Overdue interest (minor units)': 'overdueInterestMinorUnits',
      'Scheduled principal + interest arrears (minor units)': 'scheduledPrincipalAndInterestMinorUnits',
      'Saved NPA threshold reached': 'npaThresholdReached',
    }}
    filterFields={{ Status: 'status', 'Product name': 'productName' }}
    recordPredicate={hasArrearsOrMissingSchedule}
  />;
}

