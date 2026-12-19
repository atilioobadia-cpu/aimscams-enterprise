import ReportPage from './ReportPage';
export default function FeeStatusReportPage() {
  return <ReportPage title="Fee Status Report" dataEndpoint="/api/reports/fee-status" filterOptionsEndpoint="/api/reports/loan-filter-options" resultMessage="No fee status data available for the selected criteria." filters={[
    "Date range",
    "Start date",
    "End date",
    "Branch",
    "Region",
    "Charge",
    "Status",
    "Loan Officer",
    "Product Name",
    "Client Manager",
    "Submit",
    "Clear"
  ]} columns={[
    "Member Name",
    "Reference ID",
    "Membership Policy",
    "Branch",
    "Number Of Dependents",
    "Person With Disability",
    "Impairment Type",
    "Loan Officer",
    "Client Manager",
    "Loan Product",
    "Fee Type",
    "Fee Amount",
    "Outstanding Fee",
    "Status",
    "Due Date",
    "Payment Date",
    "Overdue Days"
  ]} 
  columnFields={{
    'Member Name': 'clientName',
    'Reference ID': 'accountNumber',
    'Membership Policy': 'membershipPolicy',
    Branch: 'branch',
    'Number Of Dependents': 'numberOfDependents',
    'Person With Disability': 'personWithDisability',
    'Impairment Type': 'impairmentType',
    'Loan Officer': 'loanOfficer',
    'Client Manager': 'clientManager',
    'Loan Product': 'loanProduct',
    'Fee Type': 'feeType',
    'Fee Amount': 'feeAmountMinorUnits',
    'Outstanding Fee': 'outstandingAmountMinorUnits',
    Status: 'status',
    'Due Date': 'dueDate',
    'Payment Date': 'paymentDate',
    'Overdue Days': 'overdueDays',
  }}
  filterFields={{ 'Loan Officer': 'loanOfficerId', 'Product Name': 'productId', Branch: 'branchId', Region: 'region' }}
  />;
}

