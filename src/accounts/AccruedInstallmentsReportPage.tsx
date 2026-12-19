import ReportPage from './ReportPage';
export default function AccruedInstallmentsReportPage() {
  return <ReportPage title="Accrued Installments Report" dataEndpoint="/api/reports/accrued-installments" filterOptionsEndpoint="/api/reports/accrued-installments/options" dateField="dueOn" resultMessage="No Accrued Installments Report data found." filters={[
    "Date range",
    "Start date",
    "End date",
    "Branch",
    "Group",
    "Region",
    "Loan Officer",
    "Product Name",
    "Submit",
    "Clear"
  ]} columns={[
    "Loan Number",
    "Account Number",
    "Membership Policy",
    "Client Name",
    "Branch",
    "Number Of Dependents",
    "Person With Disability",
    "Impairment Type",
    "Group",
    "Due On",
    "Loan Product",
    "Accrual Type",
    "Principal Amount",
    "Interest Amount",
    "Accrued Interest Amount",
    "Paid Accrued Interest Amount",
    "Outstanding Accrued Interest Amount"
  ]}
  filterFields={{ Branch: 'branchId', Group: 'groupId', Region: 'region', 'Loan Officer': 'loanOfficerId', 'Product Name': 'productId' }}
  columnFields={{
      'Loan Number': 'loanNumber',
      'Account Number': 'accountNumber',
      'Membership Policy': 'membershipPolicy',
      'Client Name': 'clientName',
      'Branch': 'branch',
      'Number Of Dependents': 'numberOfDependents',
      'Person With Disability': 'personWithDisability',
      'Impairment Type': 'impairmentType',
      'Group': 'group',
      'Due On': 'dueOn',
      'Loan Product': 'loanProduct',
      'Accrual Type': 'accrualType',
      'Principal Amount': 'principalAmountMinorUnits',
      'Interest Amount': 'interestAmountMinorUnits',
      'Accrued Interest Amount': 'accruedInterestAmountMinorUnits',
      'Paid Accrued Interest Amount': 'paidAccruedInterestAmountMinorUnits',
      'Outstanding Accrued Interest Amount': 'outstandingAccruedInterestAmountMinorUnits',
    }}
  />;
}

