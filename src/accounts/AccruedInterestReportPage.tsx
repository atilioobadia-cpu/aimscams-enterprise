import ReportPage from './ReportPage';
export default function AccruedInterestReportPage() {
  return <ReportPage title="Accrued Interest Report" dataEndpoint="/api/access/loan-accounts" resultMessage="No accrued interest data available for the selected criteria." filters={[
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
    "Client Name",
    "Branch",
    "Number Of Dependents",
    "Person With Disability",
    "Impairment Type",
    "Group",
    "Tenure Type",
    "Tenure",
    "Loan Officer",
    "Loan Product",
    "Member Type",
    "Membership Policy",
    "Principal Amount",
    "Interest Amount",
    "Total Repaid Principal Amount",
    "Total Repaid Interest Amount",
    "Accrued Interest Amount",
    "Outstanding Accrued Interest Amount",
    "Outstanding Principal Amount",
    "Outstanding Interest Amount"
  ]}
  columnFields={{
    'Account Number': 'accountNumber',
    'Client Name': 'memberName',
    'Loan Product': 'productName',
    'Principal Amount': 'disbursedPrincipalMinorUnits',
    'Accrued Interest Amount': 'accruedInterestMinorUnits',
    'Total Repaid Principal Amount': 'repaidPrincipalMinorUnits',
    'Outstanding Accrued Interest Amount': 'suspendedInterestMinorUnits',
    'Outstanding Principal Amount': 'balance',
  }}
  filterFields={{ Branch: 'branchId', 'Loan Officer': 'loanOfficerId', 'Product Name': 'productId' }}
  filterOptionsEndpoint="/api/reports/loan-filter-options"
  />;
}

