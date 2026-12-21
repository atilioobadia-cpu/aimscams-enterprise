import ReportPage from './ReportPage';

export default function ExpectedRepaymentReportPage() {
  return <ReportPage
    title="Expected Repayment Report"
    dataEndpoint="/api/reports/expected-repayment"
    filterOptionsEndpoint="/api/reports/loan-filter-options"
    dateField="dueDate"
    resultMessage="No expected repayment data available."
    filters={["Date range", "Start date", "End date", "Branch", "Product name", "Submit", "Clear"]}
    columns={[
      "Account number",
      "Client name",
      "Membership policy",
      "Phone number",
      "Branch",
      "Number of dependents",
      "Person with disability",
      "Impairment type",
      "Due date",
      "Principal balance",
      "Principal due",
      "Interest due",
      "Penalty due",
      "Total due",
    ]}
    columnFields={{
      "Account number": "accountNumber",
      "Client name": "clientName",
      "Membership policy": "membershipPolicy",
      "Phone number": "phoneNumber",
      Branch: "branch",
      "Number of dependents": "numberOfDependents",
      "Person with disability": "personWithDisability",
      "Impairment type": "impairmentType",
      "Due date": "dueDate",
      "Principal balance": "principalBalanceMinorUnits",
      "Principal due": "principalDueMinorUnits",
      "Interest due": "interestDueMinorUnits",
      "Penalty due": "penaltyDueMinorUnits",
      "Total due": "totalDueMinorUnits",
    }}
    filterFields={{ Branch: "branchId", "Product name": "productId" }}
  />;
}
