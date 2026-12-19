import ReportPage from './ReportPage';
const isWrittenOff = (r: Record<string, unknown>) => String(r.status ?? '').toUpperCase() === 'WRITTEN_OFF';

export default function WrittenOffLoanReportPage() {
  return <ReportPage title="Written Off Loan Report" dataEndpoint="/api/reports/written-off-loan" filterOptionsEndpoint="/api/reports/loan-filter-options" recordPredicate={isWrittenOff} resultMessage="No written off loans found for the selected criteria." filters={[
    "Date range",
    "Start date",
    "End date",
    "Branch",
    "Region",
    "Group",
    "Product Name",
    "Submit",
    "Clear"
  ]} columns={[
    "Region",
    "Branch",
    "No Of Dependent",
    "Person With Disability",
    "Impairment Type",
    "Loan Officer",
    "Client Name",
    "Membership Policy",
    "Reference Number",
    "Group",
    "Account Number",
    "Original Loan Amount",
    "Written Off Principal",
    "Written Off Interest",
    "Written Off Charges",
    "Amount Written Off",
    "Reason",
    "Write Off Date",
    "Write Off Initiator",
    "Recovered Amount From Written Off Principal"
  ]}
  columnFields={{
    'Account Number': 'accountNumber',
    'Client Name': 'memberName',
    'Loan Product': 'productName',
    Status: 'status',
    'Loan Amount': 'loanAmount',
    'Outstanding balance': 'balance',
    'Overdue days': 'overdueDays',
    'Created date': 'createdAt',
  }}
  filterFields={{ 'Branch': 'branchId', 'Group': 'groupId', 'Region': 'region', 'Loan Officer': 'loanOfficerId', 'Product Name': 'productId' }}
  />;
}

