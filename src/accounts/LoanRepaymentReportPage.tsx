import ReportPage from './ReportPage';

export default function LoanRepaymentReportPage() {
  return <ReportPage
    title="Loan Repayment Report"
    dataEndpoint="/api/reports/loan-repayment"
    filterOptionsEndpoint="/api/reports/loan-filter-options"
    dateField="repaymentDate"
    resultMessage="No loan repayment data available."
    filters={["Date range", "Start date", "End date", "Branch", "Loan officer", "Product name", "Submit", "Clear"]}
    columns={[
      "Transaction number",
      "Repayment date",
      "Account number",
      "Client name",
      "Group",
      "Branch",
      "Number of dependents",
      "Person with disability",
      "Impairment type",
      "Loan product",
      "Loan officer",
      "Payment method",
      "Member type",
      "Membership policy",
      "Tenure type",
      "Tenure",
      "Principal repaid",
      "Interest repaid",
      "Charges",
      "Total repaid",
    ]}
    columnFields={{
      "Transaction number": "transactionNumber",
      "Repayment date": "repaymentDate",
      "Account number": "accountNumber",
      "Client name": "clientName",
      Group: "group",
      Branch: "branch",
      "Number of dependents": "numberOfDependents",
      "Person with disability": "personWithDisability",
      "Impairment type": "impairmentType",
      "Loan product": "loanProduct",
      "Loan officer": "loanOfficer",
      "Payment method": "paymentMethod",
      "Member type": "memberType",
      "Membership policy": "membershipPolicy",
      "Tenure type": "tenureType",
      Tenure: "tenure",
      "Principal repaid": "principalAmountRepaidMinorUnits",
      "Interest repaid": "interestAmountRepaidMinorUnits",
      Charges: "chargesMinorUnits",
      "Total repaid": "totalAmountRepaidMinorUnits",
    }}
    filterFields={{ Branch: "branchId", "Loan officer": "loanOfficerId", "Product name": "productId" }}
  />;
}
