import ReportPage from './ReportPage';
export default function DeferredInterestReportPage() {
  return <ReportPage title="Deferred Interest Report" dataEndpoint="/api/reports/deferred-interest" filterOptionsEndpoint="/api/reports/deferred-interest/options" resultMessage="No Deferred Interest Report data found." filters={[
    "Date range",
    "Start date",
    "End date",
    "Loan Officer",
    "Product Name",
    "Branch",
    "Region",
    "Group",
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
    "Charges",
    "Total Repaid Principal Amount",
    "Total Repaid Interest Amount",
    "Accrued Interest Amount",
    "OutStanding Accrued Interest Amount",
    "Deferred Interest Amount",
    "Total Outstanding Principal Amount",
    "Total Outstanding Interest Amount",
    "Total Outstanding Charges"
  ]}
  columnFields={{
      'Loan Number': 'loanNumber',
      'Account Number': 'accountNumber',
      'Client Name': 'clientName',
      'Branch': 'branch',
      'Loan Product': 'loanProduct',
      'Principal Amount': 'principalAmountMinorUnits',
      'Interest Amount': 'interestAmountMinorUnits',
      'Charges': 'chargesMinorUnits',
      'Total Repaid Principal Amount': 'totalRepaidPrincipalMinorUnits',
      'Total Repaid Interest Amount': 'totalRepaidInterestMinorUnits',
      'Accrued Interest Amount': 'accruedInterestMinorUnits',
      'OutStanding Accrued Interest Amount': 'outstandingAccruedInterestMinorUnits',
      'Deferred Interest Amount': 'deferredInterestMinorUnits',
      'Total Outstanding Principal Amount': 'totalOutstandingPrincipalMinorUnits',
      'Total Outstanding Interest Amount': 'totalOutstandingInterestMinorUnits',
      'Total Outstanding Charges': 'totalOutstandingChargesMinorUnits',
    }}
    filterFields={{ 'Loan Officer': 'loanOfficerId', 'Product Name': 'productId', Branch: 'branchId', Group: 'groupId', Region: 'region' }}
  />;
}

