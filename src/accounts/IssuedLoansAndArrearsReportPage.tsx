import ReportPage from './ReportPage';

export default function IssuedLoansAndArrearsReportPage() {
  return <ReportPage
    title="Issued Loans And Arrears Report"
    dataEndpoint="/api/reports/issued-loans-and-arrears"
    filterOptionsEndpoint="/api/reports/loan-filter-options"
    dateField="disbursementDate"
    resultMessage="No issued loans or arrears data available."
    filters={["Date range", "Start date", "End date", "Branch", "Product name", "Submit", "Clear"]}
    columns={[
      "Account number",
      "Client name",
      "Branch",
      "Loan product",
      "Loan amount",
      "Outstanding balance",
      "Overdue days",
      "Status",
      "Disbursement date",
    ]}
    columnFields={{
      "Account number": "accountNumber",
      "Client name": "clientName",
      Branch: "branch",
      "Loan product": "loanProduct",
      "Loan amount": "loanAmountMinorUnits",
      "Outstanding balance": "outstandingBalanceMinorUnits",
      "Overdue days": "overdueDays",
      Status: "status",
      "Disbursement date": "disbursementDate",
    }}
    filterFields={{ Branch: "branchId", "Product name": "productId" }}
  />;
}
